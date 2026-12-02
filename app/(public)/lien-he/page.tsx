import type { Metadata } from "next";
import { Suspense } from "react";
import ContactForm from "../../components/contact-form";
import PageHead from "../../components/page-head";
import SiteHeader from "../../components/site-header";
import { CONTACT_NAME, EMAIL, PHONE, PHONE_LABEL } from "../../components/site-constants";
import SiteFooter from "../../components/site-footer";
import { getPublicVehicle, getPublicVehicleCategories } from "../../lib/content";

export const metadata: Metadata = {
  title: "Liên hệ tư vấn xe",
  description: "Gọi điện, gửi email hoặc gửi yêu cầu tư vấn xe tải và xe chuyên dụng qua biểu mẫu.",
  alternates: { canonical: "/lien-he" },
};

const steps = [
  ["Gửi nhu cầu", "Dòng xe, công việc và nơi xe chạy."],
  ["Làm rõ cấu hình", "Thông số, thiết bị và hồ sơ cần kiểm tra."],
  ["Xác nhận báo giá", "Theo cấu hình và thời điểm cụ thể."],
];

type ContactPageProps = { searchParams: Promise<{ xe?: string | string[] }> };

export default function ContactPage({ searchParams }: ContactPageProps) {
  return (
    <>
      <SiteHeader current="/lien-he" />
      <main id="noi-dung">
        <PageHead
          crumbs={[{ label: "Liên hệ" }]}
          title="Liên hệ tư vấn xe"
          lead="Gọi điện, gửi email hoặc ghi loại xe và việc xe sẽ làm vào biểu mẫu."
        />
        <section className="section pg-after-head" aria-label="Thông tin liên hệ và biểu mẫu">
          <div className="wrap grid grid--top">
            <aside className="span-5 pg-contact-aside">
              <ul className="rows">
                <li><span className="rows__name">Người liên hệ</span><span className="rows__value">{CONTACT_NAME}</span></li>
                <li><span className="rows__name">Điện thoại</span><a className="rows__value pg-inline-link" href={`tel:${PHONE}`}>{PHONE_LABEL}</a></li>
                <li><span className="rows__name">Email</span><a className="rows__value pg-inline-link" href={`mailto:${EMAIL}`}>{EMAIL}</a></li>
              </ul>
              <div className="stack-4">
                <h2 className="t-h3">Sau khi gửi yêu cầu</h2>
                <ol className="pg-mini-steps">
                  {steps.map(([title, text], index) => (
                    <li key={title}>
                      <span className="step-num">{index + 1}</span>
                      <div><strong>{title}</strong><p className="t-small muted">{text}</p></div>
                    </li>
                  ))}
                </ol>
              </div>
            </aside>
            <div className="span-7 start-6 pg-anchor" id="contact-form">
              <Suspense fallback={<div className="card pg-form-card muted">Đang tải biểu mẫu…</div>}>
                <ContactFormWithData searchParams={searchParams} />
              </Suspense>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter
        title="Muốn nói chuyện trực tiếp?"
        text={`${CONTACT_NAME} nghe máy trực tiếp. Biểu mẫu ở phía trên nếu bạn muốn gửi yêu cầu bằng chữ.`}
        href={`tel:${PHONE}`}
        label={`Gọi ${PHONE_LABEL}`}
      />
    </>
  );
}

/**
 * Tải danh mục và xe khách đang quan tâm (`?xe=<slug>`) từ API trước khi dựng
 * form. Slug lạ hoặc xe chưa xuất bản thì form vẫn hiện, chỉ không gắn xe.
 */
async function ContactFormWithData({ searchParams }: ContactPageProps) {
  const { xe } = await searchParams;
  const slug = typeof xe === "string" && /^[a-z0-9-]{1,120}$/.test(xe) ? xe : undefined;
  const [categories, vehicle] = await Promise.all([
    getPublicVehicleCategories(),
    slug ? getPublicVehicle(slug) : Promise.resolve(undefined),
  ]);
  return (
    <ContactForm
      categories={categories.map((category) => category.name)}
      vehicle={
        vehicle
          ? { slug: vehicle.slug, name: vehicle.name, category: vehicle.category }
          : undefined
      }
    />
  );
}
