"use client";

import { useRef, useState, type DragEvent } from "react";
import { errorMessage } from "../_lib/admin-api";
import { acceptedImageTypes, uploadImage } from "../_lib/image-upload";
import {
  isAllowedImageUrl,
  limits,
  moveItem,
  type ArticleSectionRow,
  type SpecRow,
} from "../_lib/content-fields";
import { slugify } from "../_lib/slug";

/**
 * Ô slug: khi tạo mới, slug tự sinh theo tên cho tới khi người dùng tự sửa;
 * khi chỉnh sửa, slug giữ nguyên (đổi slug làm hỏng link đã chia sẻ) nhưng có
 * nút tạo lại từ tên.
 */
export function SlugField({
  value,
  source,
  onChange,
  hint,
}: {
  value: string;
  source: string;
  onChange: (slug: string) => void;
  hint?: string;
}) {
  const suggested = slugify(source);
  return (
    <label>
      Slug
      <span className="admin-slug-field">
        <input
          maxLength={120}
          onChange={(event) => onChange(event.target.value)}
          placeholder={suggested || "vi-du-slug"}
          required
          value={value}
        />
        <button
          className="admin-table-button"
          disabled={!suggested || suggested === value}
          onClick={() => onChange(suggested)}
          title="Tạo slug từ tên"
          type="button"
        >
          ↻ Từ tên
        </button>
      </span>
      {hint && <small className="admin-field-hint">{hint}</small>}
    </label>
  );
}

function RowButtons({
  index,
  count,
  onMove,
  onRemove,
  label,
}: {
  index: number;
  count: number;
  onMove: (from: number, to: number) => void;
  onRemove: (index: number) => void;
  label: string;
}) {
  return (
    <span className="admin-row-buttons">
      <button
        aria-label={`Đưa ${label} ${index + 1} lên`}
        disabled={index === 0}
        onClick={() => onMove(index, index - 1)}
        type="button"
      >
        ↑
      </button>
      <button
        aria-label={`Đưa ${label} ${index + 1} xuống`}
        disabled={index === count - 1}
        onClick={() => onMove(index, index + 1)}
        type="button"
      >
        ↓
      </button>
      <button
        aria-label={`Xóa ${label} ${index + 1}`}
        className="is-danger"
        onClick={() => onRemove(index)}
        type="button"
      >
        ✕
      </button>
    </span>
  );
}

/** Bảng thông số kỹ thuật dạng tên/giá trị, thay cho nhập JSON thủ công. */
export function SpecsEditor({
  value,
  onChange,
}: {
  value: SpecRow[];
  onChange: (rows: SpecRow[]) => void;
}) {
  const update = (index: number, patch: Partial<SpecRow>) =>
    onChange(value.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)));
  return (
    <fieldset className="admin-fieldset admin-full-width">
      <legend>Thông số kỹ thuật</legend>
      {value.length === 0 && <p className="admin-field-hint">Chưa có thông số nào.</p>}
      <div className="admin-repeat-list">
        {value.map((row, index) => (
          <div className="admin-spec-row" key={index}>
            <input
              aria-label={`Tên thông số ${index + 1}`}
              maxLength={limits.specLabel}
              onChange={(event) => update(index, { label: event.target.value })}
              placeholder="Ví dụ: Tải trọng"
              value={row.label}
            />
            <input
              aria-label={`Giá trị thông số ${index + 1}`}
              maxLength={limits.specValue}
              onChange={(event) => update(index, { value: event.target.value })}
              placeholder="Ví dụ: 5 tấn"
              value={row.value}
            />
            <RowButtons
              count={value.length}
              index={index}
              label="thông số"
              onMove={(from, to) => onChange(moveItem(value, from, to))}
              onRemove={(target) => onChange(value.filter((_, rowIndex) => rowIndex !== target))}
            />
          </div>
        ))}
      </div>
      <button
        className="admin-add-button"
        disabled={value.length >= limits.specs}
        onClick={() => onChange([...value, { label: "", value: "" }])}
        type="button"
      >
        + Thêm thông số
      </button>
    </fieldset>
  );
}

/**
 * Ảnh của xe (tối đa 4): tải ảnh lên (nút hoặc kéo thả, nhiều ảnh một lúc) hoặc
 * dán URL. Ảnh tải lên được API chuyển sang WebP và lưu ở kho ảnh; ô URL chỉ
 * nhận link https:// hoặc đường dẫn nội bộ.
 */
export function ImageListEditor({
  value,
  onChange,
}: {
  value: string[];
  onChange: (images: string[]) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [dragging, setDragging] = useState(false);
  const free = limits.images - value.filter((image) => image.trim()).length;
  const uploading = progress !== "";

  async function upload(files: File[]) {
    if (files.length === 0 || uploading) return;
    setUploadError("");
    if (files.length > free) {
      setUploadError(
        free > 0
          ? `Chỉ còn chỗ cho ${free} ảnh; đã bỏ qua ${files.length - free} ảnh.`
          : `Mỗi xe tối đa ${limits.images} ảnh.`,
      );
      files = files.slice(0, Math.max(0, free));
    }
    // Giữ các ô đã có nội dung; ảnh mới nối vào cuối theo thứ tự chọn.
    let images = value.filter((image) => image.trim());
    for (const [index, file] of files.entries()) {
      setProgress(`Đang tải ảnh ${index + 1}/${files.length}…`);
      try {
        const uploaded = await uploadImage(file);
        images = [...images, uploaded.url];
        onChange(images);
      } catch (error) {
        setUploadError(`${file.name}: ${errorMessage(error)}`);
        break;
      }
    }
    setProgress("");
  }

  function onDrop(event: DragEvent<HTMLFieldSetElement>) {
    event.preventDefault();
    setDragging(false);
    void upload([...event.dataTransfer.files]);
  }

  return (
    <fieldset
      className={`admin-fieldset admin-full-width${dragging ? " admin-dropzone-active" : ""}`}
      onDragLeave={() => setDragging(false)}
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes("Files")) {
          event.preventDefault();
          setDragging(true);
        }
      }}
      onDrop={onDrop}
    >
      <legend>Hình ảnh (tối đa {limits.images})</legend>
      <p className="admin-field-hint">
        Tải ảnh JPEG, PNG hoặc WebP lên (kéo thả vào đây được), hoặc dán URL https://. Ảnh lớn được tự thu
        nhỏ; vị trí GPS trong ảnh chụp bị xóa. Ảnh đầu tiên là ảnh đại diện.
      </p>
      <div className="admin-repeat-list">
        {value.map((image, index) => {
          const valid = isAllowedImageUrl(image);
          return (
            <div className="admin-image-row" key={index}>
              <span className="admin-image-preview">
                {valid ? (
                  // Ảnh xem trước từ URL tùy ý: dùng <img> thường, không qua tối ưu ảnh của Next.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img alt={`Ảnh ${index + 1}`} loading="lazy" src={image.trim()} />
                ) : (
                  <span aria-hidden="true">{image.trim() ? "!" : "▧"}</span>
                )}
              </span>
              <input
                aria-invalid={image.trim() !== "" && !valid}
                aria-label={`URL ảnh ${index + 1}`}
                maxLength={limits.imageLength}
                onChange={(event) =>
                  onChange(value.map((item, itemIndex) => (itemIndex === index ? event.target.value : item)))
                }
                placeholder="https://... hoặc /images/..."
                value={image}
              />
              <RowButtons
                count={value.length}
                index={index}
                label="ảnh"
                onMove={(from, to) => onChange(moveItem(value, from, to))}
                onRemove={(target) => onChange(value.filter((_, itemIndex) => itemIndex !== target))}
              />
            </div>
          );
        })}
      </div>
      {uploadError && (
        <p className="admin-feedback admin-feedback-error" role="alert">
          {uploadError}
        </p>
      )}
      <div className="admin-image-actions">
        <button
          className="admin-add-button"
          disabled={free <= 0 || uploading}
          onClick={() => fileInput.current?.click()}
          type="button"
        >
          {uploading ? progress : "⇪ Tải ảnh lên"}
        </button>
        <button
          className="admin-add-button"
          disabled={value.length >= limits.images || uploading}
          onClick={() => onChange([...value, ""])}
          type="button"
        >
          + Thêm ảnh
        </button>
        <input
          accept={acceptedImageTypes}
          aria-label="Chọn ảnh để tải lên"
          hidden
          multiple
          onChange={(event) => {
            const files = [...(event.target.files ?? [])];
            event.target.value = "";
            void upload(files);
          }}
          ref={fileInput}
          type="file"
        />
      </div>
      <p aria-live="polite" className="sr-only">
        {progress}
      </p>
    </fieldset>
  );
}

/** Các mục của bài viết: tiêu đề mục + đoạn văn (cách nhau bằng một dòng trống). */
export function SectionsEditor({
  value,
  onChange,
}: {
  value: ArticleSectionRow[];
  onChange: (rows: ArticleSectionRow[]) => void;
}) {
  const update = (index: number, patch: Partial<ArticleSectionRow>) =>
    onChange(value.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)));
  return (
    <fieldset className="admin-fieldset admin-full-width">
      <legend>Nội dung bài viết</legend>
      <p className="admin-field-hint">Mỗi mục gồm tiêu đề và các đoạn văn; để một dòng trống giữa hai đoạn.</p>
      <div className="admin-repeat-list">
        {value.map((section, index) => (
          <div className="admin-section-row" key={index}>
            <div className="admin-section-row-head">
              <strong>Mục {index + 1}</strong>
              <RowButtons
                count={value.length}
                index={index}
                label="mục"
                onMove={(from, to) => onChange(moveItem(value, from, to))}
                onRemove={(target) => onChange(value.filter((_, rowIndex) => rowIndex !== target))}
              />
            </div>
            <input
              aria-label={`Tiêu đề mục ${index + 1}`}
              maxLength={250}
              onChange={(event) => update(index, { heading: event.target.value })}
              placeholder="Tiêu đề mục"
              value={section.heading}
            />
            <textarea
              aria-label={`Đoạn văn của mục ${index + 1}`}
              onChange={(event) => update(index, { paragraphs: event.target.value })}
              placeholder={"Đoạn văn thứ nhất...\n\nĐoạn văn thứ hai..."}
              rows={6}
              value={section.paragraphs}
            />
          </div>
        ))}
      </div>
      <button
        className="admin-add-button"
        disabled={value.length >= limits.sections}
        onClick={() => onChange([...value, { heading: "", paragraphs: "" }])}
        type="button"
      >
        + Thêm mục
      </button>
    </fieldset>
  );
}

/** Giới hạn khớp với API (migration 011) và độ dài Google hiển thị. */
export const seoLimits = { title: 70, description: 160 } as const;

/**
 * Tiêu đề và mô tả hiển thị trên Google, kèm bộ đếm ký tự và bản xem trước
 * kết quả tìm kiếm. Để trống thì trang dùng tên/tiêu đề và mô tả/tóm tắt.
 */
export function SeoFieldsEditor({
  seoTitle,
  seoDescription,
  fallbackTitle,
  fallbackDescription,
  path,
  onChange,
}: {
  seoTitle: string;
  seoDescription: string;
  fallbackTitle: string;
  fallbackDescription: string;
  /** Đường dẫn trang công khai, ví dụ /xe/xe-tai-hino. */
  path: string;
  onChange: (next: { seoTitle: string; seoDescription: string }) => void;
}) {
  const previewTitle = seoTitle.trim() || (fallbackTitle ? `${fallbackTitle} · Xe Chuyên Dụng` : "");
  const previewDescription = (seoDescription.trim() || fallbackDescription).replace(/\s+/g, " ");
  return (
    <fieldset className="admin-fieldset admin-full-width">
      <legend>Hiển thị trên Google (tùy chọn)</legend>
      <p className="admin-field-hint">
        Để trống để dùng tên và mô tả của trang. Tiêu đề nên chứa từ khóa khách hay tìm (ví dụ “xe chữa cháy 5 khối Isuzu”).
      </p>
      <label>
        Tiêu đề trên Google ({seoTitle.trim().length}/{seoLimits.title})
        <input
          maxLength={seoLimits.title}
          onChange={(event) => onChange({ seoTitle: event.target.value, seoDescription })}
          placeholder={previewTitle}
          value={seoTitle}
        />
      </label>
      <label>
        Đoạn trích trên Google ({seoDescription.trim().length}/{seoLimits.description})
        <textarea
          maxLength={seoLimits.description}
          onChange={(event) => onChange({ seoTitle, seoDescription: event.target.value })}
          placeholder={fallbackDescription.slice(0, seoLimits.description)}
          rows={2}
          value={seoDescription}
        />
      </label>
      {previewTitle && (
        <div aria-label="Xem trước kết quả tìm kiếm" className="admin-serp-preview" role="group">
          <span className="admin-serp-url">{path}</span>
          <strong className="admin-serp-title">{previewTitle}</strong>
          <span className="admin-serp-description">
            {previewDescription.length > seoLimits.description
              ? `${previewDescription.slice(0, seoLimits.description - 1)}…`
              : previewDescription}
          </span>
        </div>
      )}
    </fieldset>
  );
}
