import {
  DAILY_GOAL_OPTIONS,
  READER_FONT_FAMILIES,
  READER_LIMITS,
  contrastRatio,
  contrastMessage,
  contrastVerdict,
  type ReaderPreferences,
} from '@neuroread/shared';
import { usePreferences } from '../lib/preferences.js';

const THEMES: Array<{ value: ReaderPreferences['theme']; label: string }> = [
  { value: 'LIGHT', label: 'Cream' },
  { value: 'DARK', label: 'Dark' },
  { value: 'SEPIA', label: 'Sepia' },
  { value: 'HIGH_CONTRAST', label: 'High contrast' },
  { value: 'CUSTOM', label: 'My own colours' },
];

function Slider({
  id,
  label,
  value,
  limits,
  step,
  unit,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  limits: { min: number; max: number };
  step: number;
  unit?: string;
  onChange: (value: number) => void;
}) {
  return (
    <div className="mb-4">
      <label htmlFor={id} className="field-label flex justify-between">
        <span>{label}</span>
        <span className="font-normal text-muted">
          {value}
          {unit ?? ''}
        </span>
      </label>
      <input
        id={id}
        type="range"
        className="w-full"
        min={limits.min}
        max={limits.max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

export function ReadingSettingsPage() {
  const { prefs, update, reset, saving, error } = usePreferences();

  const ratio = contrastRatio(prefs.fgColor, prefs.bgColor);
  const verdict = contrastVerdict(prefs.fgColor, prefs.bgColor);
  const verdictFails = verdict === 'FAIL' || verdict === 'AA_LARGE_ONLY';

  return (
    <>
      <div className="flex flex-wrap gap-4 items-end justify-between mb-2">
        <div>
          <h1 className="text-3xl font-bold mb-1">Reading settings</h1>
          <p className="text-muted max-w-[640px]">
            Change anything and the sample below updates straight away. There is no right answer
            &mdash; what helps one reader does not help another.
          </p>
        </div>
        <button type="button" className="btn btn-quiet" onClick={() => void reset()}>
          Put everything back to default
        </button>
      </div>

      <p role="status" className="text-sm text-muted mb-1 min-h-[1.25rem]">
        {saving ? 'Saving…' : ''}
      </p>

      {error && (
        <p role="alert" className="alert alert-error mb-5">
          {error}
        </p>
      )}

      <section
        aria-labelledby="sample-heading"
        className="border border-border rounded-lg overflow-hidden mb-6"
      >
        <h2
          id="sample-heading"
          className="m-0 px-5 py-2.5 bg-surface border-b border-border text-sm text-muted"
        >
          Live sample
        </h2>
        <div className="py-7 px-4" style={{ background: 'var(--reader-bg)' }}>
          <div className="nr-reader-surface" data-reader-theme={prefs.theme}>
            <p>Water moves around the Earth in a cycle that never stops.</p>
            <p>
              The sun warms the oceans and the rivers, and some of that water rises into the air as
              vapour.
            </p>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="type-heading" className="card">
          <h2 id="type-heading" className="text-lg font-semibold mb-5">
            Letters and spacing
          </h2>

          <div className="mb-4">
            <label htmlFor="font" className="field-label">
              Typeface
            </label>
            <select
              id="font"
              className="input"
              value={prefs.fontFamily}
              onChange={(e) =>
                void update({ fontFamily: e.target.value as ReaderPreferences['fontFamily'] })
              }
            >
              {READER_FONT_FAMILIES.map((font) => (
                <option key={font} value={font}>
                  {font}
                </option>
              ))}
            </select>
            <p className="field-hint">
              All free to use. Try a few &mdash; the research does not point to one best font.
            </p>
          </div>

          <Slider
            id="size"
            label="Text size"
            unit=" px"
            value={prefs.fontSizePx}
            limits={READER_LIMITS.fontSizePx}
            step={1}
            onChange={(fontSizePx) => void update({ fontSizePx })}
          />
          <Slider
            id="line-height"
            label="Space between lines"
            value={prefs.lineHeight}
            limits={READER_LIMITS.lineHeight}
            step={0.1}
            onChange={(lineHeight) => void update({ lineHeight })}
          />
          <Slider
            id="letter-spacing"
            label="Space between letters"
            unit=" em"
            value={prefs.letterSpacingEm}
            limits={READER_LIMITS.letterSpacingEm}
            step={0.01}
            onChange={(letterSpacingEm) => void update({ letterSpacingEm })}
          />
          <Slider
            id="word-spacing"
            label="Space between words"
            unit=" em"
            value={prefs.wordSpacingEm}
            limits={READER_LIMITS.wordSpacingEm}
            step={0.02}
            onChange={(wordSpacingEm) => void update({ wordSpacingEm })}
          />
          <Slider
            id="paragraph-spacing"
            label="Space between paragraphs"
            unit=" px"
            value={prefs.paragraphSpacingPx}
            limits={READER_LIMITS.paragraphSpacingPx}
            step={2}
            onChange={(paragraphSpacingPx) => void update({ paragraphSpacingPx })}
          />
          <Slider
            id="text-width"
            label="Line length"
            unit=" characters"
            value={prefs.textWidthCh}
            limits={READER_LIMITS.textWidthCh}
            step={1}
            onChange={(textWidthCh) => void update({ textWidthCh })}
          />
        </section>

        <section aria-labelledby="colour-heading" className="card">
          <h2 id="colour-heading" className="text-lg font-semibold mb-5">
            Colours
          </h2>

          <fieldset className="border-0 p-0 m-0 mb-5">
            <legend className="field-label mb-2.5">Ready-made</legend>
            <div className="grid grid-cols-2 gap-2.5">
              {THEMES.map((theme) => (
                <label
                  key={theme.value}
                  className={`flex items-center gap-2 min-h-touch px-3 rounded-md cursor-pointer text-sm border ${
                    prefs.theme === theme.value
                      ? 'border-accent border-2 font-semibold'
                      : 'border-border'
                  }`}
                >
                  <input
                    type="radio"
                    name="theme"
                    checked={prefs.theme === theme.value}
                    onChange={() => void update({ theme: theme.value })}
                  />
                  {theme.label}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="mb-4">
            <label htmlFor="fg" className="field-label">
              Your own text colour
            </label>
            <input
              id="fg"
              type="color"
              className="input cursor-pointer"
              value={prefs.fgColor}
              onChange={(e) => void update({ fgColor: e.target.value, theme: 'CUSTOM' })}
            />
          </div>

          <div className="mb-4">
            <label htmlFor="bg" className="field-label">
              Your own background
            </label>
            <input
              id="bg"
              type="color"
              className="input cursor-pointer"
              value={prefs.bgColor}
              onChange={(e) => void update({ bgColor: e.target.value, theme: 'CUSTOM' })}
            />
          </div>

          {/* E5: the measured WCAG ratio, shown live. A low value warns but does
              not block — forcing a reader off a combination they prefer would be
              the wrong call. */}
          <div
            role="status"
            className={`alert ${verdictFails ? 'alert-error' : ''}`}
            style={
              verdictFails
                ? undefined
                : { borderColor: '#bfe0cd', background: '#eaf6ef', color: '#14181c' }
            }
          >
            <p className="font-bold m-0 mb-1">
              {ratio === null ? 'Pick a colour' : `Contrast ${ratio.toFixed(1)} to 1`}
            </p>
            <p className="m-0">{contrastMessage(verdict)}</p>
          </div>

          <h3 className="text-base font-semibold mt-6 mb-3">Your daily goal</h3>
          <div className="mb-5">
            <label htmlFor="daily-goal" className="field-label">
              Minutes of reading a day
            </label>
            <select
              id="daily-goal"
              className="input"
              value={prefs.dailyGoalMinutes}
              onChange={(e) => void update({ dailyGoalMinutes: Number(e.target.value) })}
            >
              {DAILY_GOAL_OPTIONS.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {minutes} minutes
                </option>
              ))}
            </select>
            <p className="field-hint">
              Yours to set, and to change whenever you like. A missed day is not counted against
              you.
            </p>
          </div>

          <h3 className="text-base font-semibold mt-6 mb-3">Reading helpers</h3>
          <div className="flex flex-col gap-3.5">
            {/* Explicit htmlFor rather than wrapping: the hint text sits below
                the name, which puts it too deep inside a wrapping label for the
                association to be dependable. */}
            <div className="flex items-start gap-2.5">
              <input
                id="syllable-split"
                type="checkbox"
                className="mt-1"
                checked={prefs.syllableSplit}
                onChange={(e) => void update({ syllableSplit: e.target.checked })}
              />
              <label htmlFor="syllable-split" className="text-sm cursor-pointer">
                <strong className="block font-semibold">Split long words into syllables</strong>
                <span className="text-muted">Arrives with the reader work in M3.</span>
              </label>
            </div>
            <div className="flex items-start gap-2.5">
              <input
                id="ruler-enabled"
                type="checkbox"
                className="mt-1"
                checked={prefs.rulerEnabled}
                onChange={(e) => void update({ rulerEnabled: e.target.checked })}
              />
              <label htmlFor="ruler-enabled" className="text-sm cursor-pointer">
                <strong className="block font-semibold">Show the reading ruler</strong>
                <span className="text-muted">Arrives in M3; the setting is saved now.</span>
              </label>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
