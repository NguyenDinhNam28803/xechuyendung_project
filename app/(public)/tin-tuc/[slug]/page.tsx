import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs } from "../../../components/page-head";
import SiteFooter from "../../../components/site-footer";
import SiteHeader from "../../../components/site-header";
import { getPublicArticle, getSlugRedirect } from "../../../lib/content";
import {
  absoluteUrl,
  breadcrumbJsonLd,
  jsonLdString,
  metaDescription,
  siteName,
  siteUrl,
} from "../../../lib/site";

type ArticlePageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: ArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = await getPublicArticle(slug);
  if (!article) {
    // Xem ghi chú ở app/(public)/xe/[slug]/page.tsx: redirect ở đây trả 308 thật cho bot.
    const current = await getSlugRedirect("article", slug);
    if (current) permanentRedirect(`/tin-tuc/${current}`);
    return { title: "Không tìm thấy bài viết", robots: { index: false } };
  }
  const description = metaDescription(article.seoDescription || article.summary);
  return {
    title: article.seoTitle ? { absolute: article.seoTitle } : article.title,
    description,
    alternates: { canonical: `/tin-tuc/${article.slug}` },
    openGraph: {
      type: "article",
      title: article.seoTitle || article.title,
      description,
      url: `/tin-tuc/${article.slug}`,
      ...(article.updatedAt ? { modifiedTime: article.updatedAt } : {}),
    },
  };
}

export default function ArticlePage({ params }: ArticlePageProps) {
  return (
    <>
      <SiteHeader current="/tin-tuc" />
      <Suspense fallback={<main id="noi-dung" className="section pg-head"><div className="wrap muted">Đang tải bài viết…</div></main>}>
        <ArticleContent params={params} />
      </Suspense>
      <SiteFooter />
    </>
  );
}

async function ArticleContent({ params }: ArticlePageProps) {
  const { slug } = await params;
  const article = await getPublicArticle(slug);
  if (!article) {
    const current = await getSlugRedirect("article", slug);
    if (current) permanentRedirect(`/tin-tuc/${current}`);
    notFound();
  }
  const url = absoluteUrl(`/tin-tuc/${article.slug}`);
  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: article.title,
      description: article.summary,
      articleSection: article.category,
      inLanguage: "vi",
      mainEntityOfPage: url,
      url,
      ...(article.updatedAt ? { dateModified: article.updatedAt } : {}),
      author: { "@type": "Organization", name: siteName, url: siteUrl() },
      publisher: { "@type": "Organization", name: siteName, url: siteUrl() },
    },
    breadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: "Kiến thức", path: "/tin-tuc" },
      { name: article.title, path: `/tin-tuc/${article.slug}` },
    ]),
  ];

  return (
    <main id="noi-dung">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(structuredData) }} />
      <article className="section pg-head" aria-labelledby="page-h">
        <div className="wrap pg-prose">
          <Breadcrumbs items={[{ href: "/tin-tuc", label: "Kiến thức" }, { label: article.title }]} />
          <header className="section-head">
            <p className="t-label muted">{article.category} · Thông tin tham khảo</p>
            <h1 id="page-h">{article.title}</h1>
            <p>{article.summary}</p>
          </header>
          {article.sections.map((section) => (
            <section key={section.heading}>
              <h2>{section.heading}</h2>
              {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            </section>
          ))}
          <aside className="card pg-callout">
            <p className="t-small">
              Nội dung chỉ mang tính tham khảo. Thông số, hồ sơ, quy định và điều kiện giao dịch cần được xác minh theo xe và thời điểm thực tế.
            </p>
          </aside>
          <p><Link className="link" href="/tin-tuc">Các bài viết khác</Link></p>
        </div>
      </article>
    </main>
  );
}
