import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { PLATFORM_TERMS } from "@/content/platform-terms";
import { PLATFORM_TERMS_VERSION } from "@/modules/developer/terms";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return { title: `${PLATFORM_TERMS[locale === "en" ? "en" : "vi"].title} – Monlabs` };
}

/** Điều khoản Platform API (game chạy ngoài hub) – công khai, có số phiên bản; studio đồng ý trước khi tạo key */
export default async function PlatformTermsPage() {
  const locale = await getLocale();
  const terms = PLATFORM_TERMS[locale === "en" ? "en" : "vi"];
  return (
    <article className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="font-display text-3xl font-bold">{terms.title}</h1>
      <p className="mt-1 text-xs text-muted">
        {locale === "en" ? "Version" : "Phiên bản"}: {PLATFORM_TERMS_VERSION}
      </p>
      <p className="mt-6 text-muted">{terms.intro}</p>
      {terms.sections.map((s) => (
        <section key={s.heading} className="mt-8">
          <h2 className="font-display text-xl font-semibold">{s.heading}</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-muted marker:text-neon">
            {s.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}
    </article>
  );
}
