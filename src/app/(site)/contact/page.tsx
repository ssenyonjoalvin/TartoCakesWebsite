import type { Metadata } from "next";
import JsonLd from "@/components/JsonLd";
import { bakeryJsonLd } from "@/lib/structured-data";
import LocationMap, { LocationDetails } from "@/components/LocationMap";
import SocialIcons from "@/components/SocialIcons";
import { contactInfo, formatPhone, phoneHref } from "@/data/contact";
import { getSiteSettings } from "@/lib/site-settings";

export const metadata: Metadata = {
  title: "Contact",
  alternates: { canonical: "/contact" },
  description:
    "Contact Tarto Cakes UG. Call, email, or visit us at Pelican House, Stella — Najjanankumbi.",
};

export default async function ContactPage() {
  const settings = await getSiteSettings();
  const { openingHours } = settings.business;

  return (
    <>
      <JsonLd data={bakeryJsonLd()} />
      <section className="bg-tarto-cream py-14">
        <div className="site-container">
          <div className="text-center">
            <p className="text-sm font-semibold tracking-[0.18em] text-tarto-amber">
              WE&apos;D LOVE TO HEAR FROM YOU
            </p>
            <h1 className="mt-3 text-4xl font-bold text-tarto-ink sm:text-5xl">
              Get in Touch
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-tarto-ink/70">
              Call, email, or visit Tarto Cakes UG. Find our contact details,
              opening hours, and location below.
            </p>
          </div>

          <div className="mt-12 grid items-stretch gap-8 lg:grid-cols-2">
            <div>
              <div className="h-full rounded-2xl bg-white p-6 shadow-sm">
                <h2 className="text-xl font-bold text-tarto-ink">
                  Contact Information
                </h2>
                <ul className="mt-5 space-y-4 text-sm text-tarto-ink/80">
                  <li className="flex gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tarto-yellow/50 text-tarto-red">
                      <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current stroke-2">
                        <path d="M6 4h3l2 5-2 1a12 12 0 0 0 5 5l1-2 5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 4 6a2 2 0 0 1 2-2z" />
                      </svg>
                    </span>
                    <div>
                      <p className="font-semibold text-tarto-ink">Phone</p>
                      {contactInfo.phones.map((phone) => (
                        <p key={phone}>
                          <a href={phoneHref(phone)} className="hover:text-tarto-red">
                            {formatPhone(phone)}
                          </a>
                        </p>
                      ))}
                    </div>
                  </li>
                  <li className="flex gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tarto-yellow/50 text-tarto-red">
                      <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current stroke-2">
                        <rect x="3" y="5" width="18" height="14" rx="2" />
                        <path d="m3 7 9 7 9-7" />
                      </svg>
                    </span>
                    <div>
                      <p className="font-semibold text-tarto-ink">Email</p>
                      <a href={`mailto:${contactInfo.email}`} className="hover:text-tarto-red">
                        {contactInfo.email}
                      </a>
                    </div>
                  </li>
                  <li className="flex gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tarto-yellow/50 text-tarto-red">
                      <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current stroke-2">
                        <path d="M12 21s7-5.2 7-11a7 7 0 1 0-14 0c0 5.8 7 11 7 11z" />
                        <circle cx="12" cy="10" r="2.5" />
                      </svg>
                    </span>
                    <div>
                      <p className="font-semibold text-tarto-ink">Address</p>
                      <p className="font-semibold text-tarto-ink">
                        {contactInfo.businessName}
                      </p>
                      <p className="text-tarto-ink/70">
                        At {contactInfo.mapLandmark}
                      </p>
                      <p>{contactInfo.address}</p>
                      <p>{contactInfo.city}</p>
                    </div>
                  </li>
                  {openingHours ? (
                    <li className="flex gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tarto-yellow/50 text-tarto-red">
                        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current stroke-2" aria-hidden>
                          <circle cx="12" cy="12" r="9" />
                          <path d="M12 7v5l3.5 2" strokeLinecap="round" />
                        </svg>
                      </span>
                      <div>
                        <p className="font-semibold text-tarto-ink">Opening hours</p>
                        <p className="whitespace-pre-line">{openingHours}</p>
                      </div>
                    </li>
                  ) : null}
                </ul>

                <div className="mt-6">
                  <p className="mb-3 text-sm font-semibold text-tarto-ink">Follow us</p>
                  <SocialIcons variant="light" />
                </div>
              </div>

            </div>
            <LocationDetails />
          </div>

          <div className="mt-8">
            <LocationMap />
          </div>
        </div>
      </section>
    </>
  );
}
