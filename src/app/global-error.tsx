"use client";

import { useEffect } from "react";
import "./globals.css";
import { Button, buttonClasses } from "@/components/ui/Button";
import { contactInfo, formatPhone, phoneHref } from "@/data/contact";

type Props = {
  error: Error & { digest?: string };
};

/**
 * Last resort: shown when a layout itself fails, so no other error page can.
 * It replaces the root layout, which is why it has its own <html> and <body>.
 * Keep it free of database reads.
 */
export default function GlobalError({ error }: Props) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="flex min-h-dvh items-center bg-tarto-cream font-sans text-tarto-ink">
        <title>Something went wrong | Tarto Cakes UG</title>
        <main className="site-container mx-auto max-w-xl py-20 text-center">
          <h1 className="text-3xl font-bold sm:text-4xl">
            Our website is having trouble
          </h1>
          <p className="mt-4 text-tarto-ink/75">
            Please try again in a moment. You can still order by phone or email.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Button onClick={() => window.location.reload()} size="lg">
              Try again
            </Button>
            {contactInfo.phones.map((phone) => (
              <a
                key={phone}
                href={phoneHref(phone)}
                className={buttonClasses({ variant: "outline", size: "lg" })}
              >
                Call {formatPhone(phone)}
              </a>
            ))}
          </div>
          <p className="mt-6 text-sm">
            <a href={`mailto:${contactInfo.email}`} className="underline">
              {contactInfo.email}
            </a>
          </p>
        </main>
      </body>
    </html>
  );
}
