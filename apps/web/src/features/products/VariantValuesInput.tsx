import { useId, useRef } from 'react';
import { ListToolbarIcon } from '../../app/ListToolbarIcon.js';
import { addVariantValues, sameVariantValue, variantValues, type VariantAttributeDraft } from './product-variants.js';

const quickLimit = 12;

type VariantValuesInputProps = {
  name: string;
  draft: VariantAttributeDraft;
  known: string[];
  error: string;
  onChange: (update: Partial<VariantAttributeDraft>, error: string) => void;
};

export function VariantValuesInput({ name, draft, known, error, onChange }: VariantValuesInputProps) {
  const errorId = useId();
  const input = useRef<HTMLInputElement>(null);
  const values = variantValues(draft.rawValues);
  const typing = draft.typing ?? '';
  const keyword = typing.trim().toLocaleLowerCase('vi');
  const unused = known.filter(value => !values.some(added => sameVariantValue(added, value)) &&
    value.toLocaleLowerCase('vi').includes(keyword));

  function add(text: string) {
    const result = addVariantValues(draft.rawValues, text);
    onChange({ rawValues: result.rawValues, ...(result.error ? {} : { typing: '' }) }, result.error);
  }

  return (
    <div className="variant-values">
      <label className="field">
        Giá trị {name}
        <input ref={input} value={typing} autoComplete="off" enterKeyHint="enter" placeholder="Gõ giá trị rồi nhấn Enter"
          aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined}
          onChange={event => onChange({ typing: event.target.value }, '')}
          onKeyDown={event => {
            // Bộ gõ tiếng Việt dùng Enter để chốt chữ đang ghép.
            if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
            event.preventDefault();
            if (typing.trim()) add(typing);
          }}
          onPaste={event => {
            const text = event.clipboardData.getData('text');
            if (!/[\r\n]/u.test(text.trim())) return;
            event.preventDefault();
            add(text);
          }} />
      </label>
      {error && <p className="field-error" id={errorId} role="alert">{error}</p>}
      {values.length > 0 && (
        <ul className="variant-tags" aria-label={'Đã thêm cho ' + name}>
          {values.map(value => (
            <li key={value}>
              <span>{value}</span>
              <button type="button" aria-label={'Xóa giá trị ' + value} onClick={() => {
                onChange({ rawValues: values.filter(other => other !== value).join('\n') }, '');
                input.current?.focus();
              }}><ListToolbarIcon name="close" /></button>
            </li>
          ))}
        </ul>
      )}
      {unused.length > 0 && (
        <div className="variant-quick" role="group" aria-label={'Chọn nhanh ' + name}>
          <span>Chọn nhanh</span>
          {unused.slice(0, quickLimit).map(value => (
            <button key={value} type="button" onClick={() => {
              add(value);
              input.current?.focus();
            }}>{value}</button>
          ))}
          {unused.length > quickLimit && <small>Còn {unused.length - quickLimit} giá trị, gõ để tìm.</small>}
        </div>
      )}
    </div>
  );
}
