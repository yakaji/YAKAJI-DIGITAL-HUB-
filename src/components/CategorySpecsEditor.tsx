import { SlidersHorizontal } from 'lucide-react';
import {
  getCategorySpecSchema,
  type CategorySpecsRecord,
} from '../utils/categoryListingDetails';

interface CategorySpecsEditorProps {
  category: string;
  value?: CategorySpecsRecord;
  disabled?: boolean;
  onChange: (next: CategorySpecsRecord) => void;
}

export function CategorySpecsEditor({
  category,
  value,
  disabled,
  onChange,
}: CategorySpecsEditorProps) {
  const schema = getCategorySpecSchema(category);
  if (!schema) return null;

  const specs = value || {};

  function updateField(key: string, nextVal: string) {
    const next: CategorySpecsRecord = { ...specs };
    if (nextVal) {
      next[key] = nextVal;
    } else {
      delete next[key];
    }
    onChange(next);
  }

  const filledCount = schema.fields.filter((f) => Boolean(specs[f.key]?.trim())).length;

  return (
    <section
      className="full-field category-specs-editor"
      aria-label={`${schema.category} specifications`}
    >
      <div className="category-specs-head">
        <div>
          <span className="digital-eyebrow">{schema.eyebrow}</span>
          <b>{schema.title}</b>
          <small>{schema.subtitle}</small>
        </div>
        <span className="category-specs-badge">
          <SlidersHorizontal size={13} />
          <span>
            {filledCount}/{schema.fields.length} filled
          </span>
        </span>
      </div>

      <div className="category-specs-grid">
        {schema.fields.map((field) => {
          const val = specs[field.key] || '';
          const isWide = field.type === 'textarea';
          return (
            <label
              key={field.key}
              className={isWide ? 'category-spec-field is-wide' : 'category-spec-field'}
            >
              {field.label}
              {field.type === 'select' && field.options?.length ? (
                <select
                  disabled={disabled}
                  value={val}
                  onChange={(e) => updateField(field.key, e.target.value)}
                >
                  <option value="">{field.placeholder}</option>
                  {field.options.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              ) : field.type === 'textarea' ? (
                <textarea
                  rows={2}
                  disabled={disabled}
                  maxLength={field.maxLength || 260}
                  value={val}
                  onChange={(e) => updateField(field.key, e.target.value)}
                  placeholder={field.placeholder}
                />
              ) : (
                <input
                  type="text"
                  disabled={disabled}
                  maxLength={field.maxLength || 140}
                  value={val}
                  onChange={(e) => updateField(field.key, e.target.value)}
                  placeholder={field.placeholder}
                />
              )}
            </label>
          );
        })}
      </div>
    </section>
  );
}
