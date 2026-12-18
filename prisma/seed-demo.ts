
import "dotenv/config";
import { randomBytes } from "node:crypto";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient, type OrderStatus } from "../src/generated/prisma/client";
import { parseDatabaseUrl } from "../src/lib/db-url";
import { hashPassword } from "../src/lib/password";
import { seedCatalog } from "./seed-catalog";
import { cakes as catalog } from "../src/data/cakes";

const PREFIX = "demo-3m-";
const db = parseDatabaseUrl();
if (!["localhost", "127.0.0.1", "::1"].includes(db.host)) {
  throw new Error("Sample data is restricted to a local development database.");
}
const prisma = new PrismaClient({
  adapter: new PrismaMariaDb({ ...db, connectionLimit: 2, allowPublicKeyRetrieval: true }),
});
const id = (kind: string, index: number) => `${PREFIX}${kind}-${index}`;
const firstNames = ["Grace", "Daniel", "Sarah", "Brian", "Esther", "Isaac", "Ruth", "David", "Joan", "Samuel", "Mercy", "Peter", "Diana", "Joseph", "Agnes", "Emmanuel"];
const lastNames = ["Nabirye", "Kato", "Namukasa", "Mugisha", "Namutebi", "Ssemanda", "Nakato", "Okello", "Nansubuga", "Wasswa", "Nambi", "Ochieng", "Atim", "Tumusiime", "Akello"];
const areas = ["Ntinda", "Kisaasi", "Bukoto", "Kansanga", "Muyenga", "Naalya", "Lubowa", "Kira", "Najjanankumbi", "Kololo", "Entebbe", "Najjera"];
const end = new Date();
end.setUTCHours(0, 0, 0, 0);
const start = new Date(end);
start.setUTCMonth(start.getUTCMonth() - 3);
const dayCount = Math.round((end.getTime() - start.getTime()) / 86_400_000);
function dateAt(day: number, hour = 9) {
  return new Date(start.getTime() + day * 86_400_000 + hour * 3_600_000);
}

async function main() {
  console.log("Seeding fictional local business activity; existing records are preserved.");
  await seedCatalog(prisma);
  const cakes = await prisma.cake.findMany({ where: { slug: { in: catalog.map((cake) => cake.slug) } }, orderBy: { slug: "asc" } });
  const sizes = await prisma.cakeSize.findMany({ orderBy: { name: "asc" } });
  if (!cakes.length || !sizes.length) throw new Error("Catalog must contain cakes and sizes.");

  // Inactive staff exercise user management without introducing demo logins.
  for (let i = 0; i < 3; i++) {
    await prisma.adminUser.upsert({
      where: { id: id("staff", i) }, update: {},
      create: { id: id("staff", i), name: `[Sample] ${["Bakery Editor", "Customer Care", "Content Editor"][i]}`, email: `staff${i}@example.invalid`, passwordHash: hashPassword(randomBytes(32).toString("hex")), active: false, role: "EDITOR", createdAt: dateAt(i) },
    });
  }
  const customers = [];
  for (let i = 0; i < 240; i++) {
    const customer = await prisma.customer.upsert({
      where: { id: id("customer", i) }, update: {},
      create: { id: id("customer", i), name: `[Sample] ${firstNames[i % 16]} ${lastNames[Math.floor(i / 16) % 15]}`, email: `customer${i + 1}@example.invalid`, phone: `DEMO-${String(i + 1).padStart(4, "0")}`, notes: `Fictional demo customer. Area: ${areas[i % areas.length]}. ${i % 5 === 0 ? "Repeat celebration orders; prefers collection." : "Contact to confirm design and delivery details."}`, createdAt: dateAt(Math.floor(i / 720 * dayCount) - 1) },
    });
    customers.push(customer);
  }

  const counts: Record<string, number> = {};
  for (let i = 0; i < 720; i++) {
    // First visit precedes repeat orders; the busiest activity is recent.
    const customer = customers[i % customers.length];
    const cake = cakes[(i * 7 + Math.floor(i / 9)) % cakes.length];
    const day = Math.floor(i / 720 * dayCount);
    const age = dayCount - day;
    const phase = i % 10;
    let status: OrderStatus;
    if (age > 14) status = phase === 0 ? "CANCELLED" : "COMPLETED";
    else if (age > 7) status = phase < 6 ? "COMPLETED" : phase === 9 ? "CANCELLED" : "CONFIRMED";
    else status = (["NEW", "NEW", "CONTACTED", "CONTACTED", "QUOTED", "QUOTED", "CONFIRMED", "CONFIRMED", "COMPLETED", "CANCELLED"] as OrderStatus[])[phase];
    counts[status] = (counts[status] ?? 0) + 1;
    const createdAt = dateAt(day, 6 + i % 12);
    const completed = status === "COMPLETED";
    const eventDay = completed || status === "CANCELLED" ? Math.min(dayCount - 1, day + 2 + i % 5) : dayCount + 1 + i % 14;
    const flavors = Array.isArray(cake.flavors) ? cake.flavors : [];
    await prisma.cakeOrder.upsert({
      where: { id: id("order", i) }, update: {},
      create: { id: id("order", i), customerId: customer.id, cakeId: cake.id, cakeName: cake.name, occasionId: cake.occasionId, name: customer.name, email: customer.email!, phone: customer.phone!, status, createdAt, updatedAt: completed ? dateAt(eventDay, 15) : createdAt, eventDate: dateAt(eventDay, 12), size: sizes[i % sizes.length].name, flavor: String(flavors[i % Math.max(1, flavors.length)] ?? "Vanilla"), design: ["Cream and gold finish with a handwritten message", "Pastel flowers and a personalised topper", "Chocolate drip with fresh finishing details", "Clean white finish with colourful piping"][i % 4], deliveryMethod: i % 4 === 0 ? "pickup" : "delivery", deliveryLocation: i % 4 === 0 ? null : `[Sample] ${areas[i % areas.length]} - venue details to confirm`, message: `[Sample enquiry ${i + 1}] Please prepare ${cake.name} for our celebration. ${i % 3 === 0 ? "Please send a quotation before confirming." : "Please confirm availability and serving size."}`, notes: `[Sample data] ${status === "CANCELLED" ? "Event postponed; enquiry closed." : completed ? "Design approved, cake collected or delivered, and order closed." : "Follow up to confirm final design, event time, and delivery instructions."}`, referenceImages: i % 6 === 0 ? [cake.image] : [] },
    });
  }

  for (let i = 0; i < 120; i++) {
    const customer = customers[i];
    const cake = cakes[(i * 7 + Math.floor(i / 9)) % cakes.length];
    const comment = ["The cake arrived neatly boxed and the decoration matched our brief. We enjoyed sharing it at the party.", "The sponge was soft and the flavour balanced. Ordering and collection were straightforward.", "Our guests loved the design. We would order again for the next family celebration.", "Lovely finishing and helpful updates. The delivery window could have been communicated earlier.", "A beautiful centrepiece for our celebration, with enough servings for the whole group."][i % 5];
    await prisma.cakeReview.upsert({ where: { id: id("review", i) }, update: {}, create: { id: id("review", i), cakeId: cake.id, name: customer.name, email: customer.email!, rating: i % 11 === 0 ? 3 : i % 4 === 0 ? 4 : 5, comment: `[Fictional sample review] ${comment}`, status: i >= 112 ? "PENDING" : i >= 108 ? "HIDDEN" : "APPROVED", createdAt: dateAt(Math.floor(i / 120 * (dayCount - 6)) + 5) } });
  }

  const topics = ["Planning a birthday cake", "Choosing portions for your guests", "Wedding cake tasting notes", "A guide to chocolate finishes", "Pastel celebration ideas", "Transporting a celebration cake", "Matching flavours to your event", "Planning an office celebration", "Small cakes for family gatherings", "Personalised cake messages", "Behind the scenes in the bakery", "Celebration inspiration for next month"];
  for (let i = 0; i < topics.length; i++) {
    const cake = cakes[i % cakes.length];
    await prisma.blogPost.upsert({ where: { slug: `${PREFIX}journal-${i + 1}` }, update: {}, create: { id: id("post", i), slug: `${PREFIX}journal-${i + 1}`, title: `[Sample] ${topics[i]}`, excerpt: "Sample bakery journal: practical ideas for planning a celebration, choosing a design, and sharing a cake with your guests.", category: ["Planning", "Inspiration", "Behind the scenes"][i % 3], coverImage: cake.image, gallery: [cake.image], sections: [{ heading: "Start with the celebration", body: "Choose your event date, approximate guest count, and a colour palette before discussing the design. This fictional article demonstrates the bakery journal layout." }, { heading: "Confirm the details", body: "Discuss portions, flavour, the personalised message, and collection or delivery arrangements with the bakery before confirming your order." }], featured: i === 8, status: i >= 10 ? "DRAFT" : "PUBLISHED", authorId: id("staff", i % 3), occasionId: cake.occasionId, publishedAt: i >= 10 ? null : dateAt(Math.floor(i / 12 * dayCount)), createdAt: dateAt(Math.floor(i / 12 * dayCount)) } });
  }

  for (const [i, image] of [...new Set(cakes.map((cake) => cake.image))].entries()) {
    await prisma.mediaAsset.upsert({ where: { id: id("media", i) }, update: {}, create: { id: id("media", i), filename: image.split("/").pop()!, url: image, alt: "Sample catalog cake photograph", mimeType: image.endsWith(".png") ? "image/png" : "image/jpeg", createdAt: dateAt(i % dayCount) } });
  }
  const settings = {
    "business.info": JSON.stringify({ openingHours: "Sample: Monday-Saturday, 8am-6pm", deliveryAreas: "Sample: Kampala, Wakiso and Entebbe by arrangement", deliveryFees: "Sample: Quoted individually based on distance and cake size", orderNotice: "Sample: 3 days for celebration cakes; 3 weeks for wedding cakes", sameDayOrders: "Sample: Subject to availability; please call to confirm", pickupInfo: "Sample: Arrange a collection time with the bakery", paymentMethods: "Sample: Mobile money, bank transfer or cash; confirm with the bakery", quoteResponseTime: "Sample: Within one working day" }),
    "faq.items": JSON.stringify([ ["How early should I order?", "Sample policy: allow three days for celebration cakes and three weeks for wedding cakes."], ["Can I personalise a design?", "Sample policy: share your preferred colours, message and reference image when requesting a quote."], ["Do you deliver?", "Sample policy: delivery around Kampala is arranged individually; confirm the location and fee before booking."], ["How should I store my cake?", "Ask the bakery for storage instructions specific to the cake and its ingredients."], ["Can you accommodate dietary requirements?", "Discuss ingredients and cross-contact with the bakery before placing an order."] ].map(([question, answer], i) => ({ id: id("faq", i), question, answer, published: true }))),
  };
  for (const [key, value] of Object.entries(settings)) {
    const existing = await prisma.siteSetting.findUnique({ where: { key } });
    if (!existing) await prisma.siteSetting.create({ data: { key, value } });
    else if (["", "{}", "[]"].includes(existing.value.trim())) await prisma.siteSetting.update({ where: { key }, data: { value } });
  }
  console.log(JSON.stringify({ period: { from: start.toISOString(), through: end.toISOString() }, customers: 240, orders: 720, orderStatuses: counts, reviews: 120, blogPosts: 12, inactiveStaff: 3 }, null, 2));
  // Check the saved data, including on reruns, rather than reporting input counts alone.
  const [orders, customerCount, reviews, posts] = await Promise.all([
    prisma.cakeOrder.count({ where: { id: { startsWith: PREFIX } } }),
    prisma.customer.count({ where: { id: { startsWith: PREFIX } } }),
    prisma.cakeReview.count({ where: { id: { startsWith: PREFIX } } }),
    prisma.blogPost.count({ where: { id: { startsWith: PREFIX } } }),
  ]);
  if (orders !== 720 || customerCount !== 240 || reviews !== 120 || posts !== 12) throw new Error("Saved sample record counts do not match the expected dataset.");
  console.log("Verified saved sample record counts.");
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(async () => { await prisma.$disconnect(); });

