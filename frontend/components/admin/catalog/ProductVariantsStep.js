import {
  inputClass,
  labelClass,
  mainButton,
} from './catalogApi';

export default function ProductVariantsStep({
  options,
  optionSets = [],
  variants,
  optionDirty,
  onAddOption,
  onEditOption,
  onRemoveOption,
  onGenerate,
  onVariantChange,
  onSetDefault,
  onRemoveVariant,
}) {
  return (
    <div className="grid gap-5">
      <div>
        <h3 className="text-lg">Variant Options & Inventory</h3>
        <p className="mt-1 text-sm text-taupe-600">
          Pick a saved attribute such as Colour, Size or Weight and tick the ones this product comes in. Every combination becomes its own SKU with its own price and stock.
        </p>
      </div>

      <section className="grid gap-3 rounded-xl border border-taupe-200 p-4">
        <div className="flex items-center justify-between">
          <h4 className="font-medium">Options</h4>
          <button
            type="button"
            className="text-sm font-medium text-primary-deep"
            onClick={onAddOption}
          >
            + Add Option
          </button>
        </div>

        {options.length === 0 && (
          <p className="text-sm text-taupe-600">
            No options (simple product with one SKU).
          </p>
        )}

        {options.map((option, index) => {
          const set = optionSets.find(x => x.name.toLowerCase() === String(option.name || '').trim().toLowerCase());
          const chosen = new Set(option.values);
          const extras = set ? option.values.filter(v => !set.values.some(x => x.value === v)) : [];
          const toggle = value => onEditOption(index, {
            values: chosen.has(value) ? option.values.filter(v => v !== value) : [...option.values, value],
          });
          return (
            <div key={index} className="grid gap-3 border-t border-taupe-100 py-3">
              <div className="flex flex-wrap items-end gap-3">
                <label className={`${labelClass} min-w-[200px]`}>
                  Option
                  <select
                    className={inputClass}
                    value={set ? set.name : (option.name ? '__own' : '')}
                    onChange={event => {
                      const v = event.target.value;
                      onEditOption(index, v === '__own' ? { name: option.name || 'Custom', values: [] } : { name: v, values: [] });
                    }}
                  >
                    <option value="">Choose…</option>
                    {optionSets.map(x => <option key={x.id} value={x.name}>{x.name} </option>)}
                    <option value="__own">Type my own</option>
                  </select>
                </label>
                <button type="button" className="pb-2.5 text-sm text-red-700" onClick={() => onRemoveOption(index)}>Remove</button>
              </div>

              {set ? (
                <div className="grid gap-2">
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span className="font-medium text-taupe-700">{option.values.length} selected</span>
                    <button type="button" className="text-primary-deep underline" onClick={() => onEditOption(index, { values: [...set.values.map(x => x.value), ...extras] })}>Select all</button>
                    <button type="button" className="text-primary-deep underline" onClick={() => onEditOption(index, { values: [] })}>Clear</button>
                    <a href="/admin/attributes?tab=variants" target="_blank" rel="noreferrer" className="ml-auto text-taupe-600 underline">Edit values</a>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {[...set.values.map(x => ({ value: x.value, swatch: x.swatch })), ...extras.map(value => ({ value, swatch: null }))].map(x => (
                      <button
                        key={x.value}
                        type="button"
                        aria-pressed={chosen.has(x.value)}
                        onClick={() => toggle(x.value)}
                        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${chosen.has(x.value) ? 'border-taupe-900 bg-taupe-900 text-white' : 'border-taupe-200 bg-white text-taupe-800 hover:border-taupe-400'}`}
                      >
                        {x.swatch && <span className="h-4 w-4 rounded-full border border-white/60 ring-1 ring-taupe-300" style={{ background: x.swatch }} />}
                        {x.value}
                      </button>
                    ))}
                    {set.values.length === 0 && <p className="text-sm text-taupe-600">This list is empty. Add values in Products → Attributes → Colour, Size, Weight.</p>}
                  </div>
                </div>
              ) : option.name ? (
                <div className="grid gap-3 md:grid-cols-[1fr_2fr]">
                  <label className={labelClass}>
                    Option Name
                    <input className={inputClass} placeholder="RAM" value={option.name} onChange={event => onEditOption(index, { name: event.target.value })} />
                  </label>
                  <label className={labelClass}>
                    Values (comma separated)
                    <input className={inputClass} placeholder="8GB, 16GB" value={option.values.join(', ')} onChange={event => onEditOption(index, { values: event.target.value.split(',').map(value => value.trim()) })} />
                  </label>
                </div>
              ) : null}
            </div>
          );
        })}

        <button type="button" className={mainButton} onClick={onGenerate}>
          Generate / Update Variants
        </button>

        {optionDirty && (
          <p className="text-sm text-amber-700">
            Options changed. Regenerate before saving.
          </p>
        )}
      </section>

      <section className="grid gap-3">
        <h4 className="font-medium">SKU List ({variants.length})</h4>

        {variants.length === 0 && (
          <p className="text-sm text-taupe-600">
            Click Generate / Update Variants to create purchasable SKUs.
          </p>
        )}

        {variants.map((variant, index) => (
          <div
            key={variant.id || `${index}-${variant.label}`}
            className="grid gap-3 rounded-xl border border-taupe-200 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm font-medium">
                {variant.label || 'Variant'}{' '}
                {variant.id && (
                  <span className="text-xs text-taupe-600">#{variant.id}</span>
                )}
              </span>

              <label className="flex items-center gap-2 text-xs">
                <input
                  type="radio"
                  name="default-variant"
                  checked={!!variant.is_default}
                  onChange={() => onSetDefault(index)}
                />
                Default SKU
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <label className={labelClass}>
                SKU *
                <input
                  className={inputClass}
                  value={variant.sku || ''}
                  onChange={event => onVariantChange(
                    index,
                    'sku',
                    event.target.value.toUpperCase()
                  )}
                />
              </label>

              <label className={labelClass}>
                Selling Price (৳) *
                <input
                  className={inputClass}
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={variant.price}
                  onChange={event => onVariantChange(index, 'price', event.target.value)}
                />
              </label>

              <label className={labelClass}>
                Compare Price (৳)
                <input
                  className={inputClass}
                  type="number"
                  min="0"
                  step="0.01"
                  value={variant.compare_at_price ?? ''}
                  onChange={event => onVariantChange(
                    index,
                    'compare_at_price',
                    event.target.value
                  )}
                />
              </label>

              <label className={labelClass}>
                Stock *
                <input
                  className={inputClass}
                  type="number"
                  min="0"
                  step="1"
                  value={variant.stock}
                  onChange={event => onVariantChange(index, 'stock', event.target.value)}
                />
              </label>
            </div>

            <p className="text-xs text-taupe-600">
              {variant.selections.map(selection =>
                `${selection.option_code}: ${selection.value}`
              ).join(' · ') || 'Simple product'}
            </p>

            <button
              type="button"
              className="self-end text-xs text-red-700 hover:underline"
              onClick={() => onRemoveVariant(index)}
            >
              Remove SKU
            </button>
          </div>
        ))}
      </section>
    </div>
  );
}
