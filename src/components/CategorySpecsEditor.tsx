import { useState } from 'react';
import { ChevronDown, ChevronUp, SlidersHorizontal } from 'lucide-react';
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
  const [expanded, setExpanded] = useState(true);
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
      aria-label={`${schema.category} optional specifications`}
    >
      <div className="category-specs-head">
        <div>
          <span className="digital-eyebrow">{schema.eyebrow} · OPTIONAL</span>
          <b>
            {schema.title} <span className="optional-pill">Optional</span>
          </b>
          <small>
            All fields below are optional — fill what helps buyers or leave everything blank to publish faster. {schema.subtitle}
          </small>
        </div>
        <div className="category-specs-actions">
          <span className="category-specs-badge">
            <SlidersHorizontal size={13} />
            <span>
              Optional · {filledCount}/{schema.fields.length} filled
            </span>
          </span>
          <button
            type="button"
            className="category-specs-toggle"
            aria-expanded={expanded}
            onClick={() => setExpanded((prev) => !prev)}
          >
            {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            <span>{expanded ? 'Hide optional' : 'Show optional'}</span>
          </button>
        </div>
      </div>

      {expanded && (
        <div className="category-specs-grid">
          {schema.fields.map((field) => {
            const val = specs[field.key] || '';
            const isWide = field.type === 'textarea';
            return (
              <label
                key={field.key}
                className={isWide ? 'category-spec-field is-wide' : 'category-spec-field'}
              >
                <span>{field.label}</span>
                {field.type === 'select' && field.options?.length ? (
                  <select
                    disabled={disabled}
                    value={val}
                    onChange={(e) => updateField(field.key, e.target.value)}
                  >
                    <option value="">{field.placeholder} (optional)</option>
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
                    placeholder={`Optional — ${field.placeholder}`}
                  />
                ) : (
                  <input
                    type="text"
                    disabled={disabled}
                    maxLength={field.maxLength || 140}
                    value={val}
                    onChange={(e) => updateField(field.key, e.target.value)}
                    placeholder={`Optional — ${field.placeholder}`}
                  />
                )}
              </label>
            );
          })}
        </div>
      )}
    </section>
  );
}
