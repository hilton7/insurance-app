import { useState } from 'react';
import { Button, Card, ErrorText, Field, Row, Subtitle, Body } from './ui';
import type { CarInput } from '../lib/cars';
import { formatPlate, isValidPlate, isoToDayMonthYear, parseDayMonthYear } from '../lib/validation';
import { useIsWide } from '../theme';

type Props = {
  initial?: Partial<CarInput>;
  submitLabel: string;
  onSubmit: (car: CarInput) => Promise<void>;
};

type Errors = Partial<Record<'plate' | 'make' | 'model' | 'year' | 'value' | 'ins' | 'lic', string>>;

export function CarForm({ initial, submitLabel, onSubmit }: Props) {
  const wide = useIsWide();
  const [plate, setPlate] = useState(initial?.plate ? formatPlate(initial.plate) : '');
  const [make, setMake] = useState(initial?.make ?? '');
  const [model, setModel] = useState(initial?.model ?? '');
  const [year, setYear] = useState(initial?.year ? String(initial.year) : '');
  const [value, setValue] = useState(initial?.value_usd != null ? String(initial.value_usd) : '');
  const [insurer, setInsurer] = useState(initial?.current_insurer ?? '');
  const [insUntil, setInsUntil] = useState(isoToDayMonthYear(initial?.insurance_expires_on));
  const [licUntil, setLicUntil] = useState(isoToDayMonthYear(initial?.licence_expires_on));
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError(null);
    const next: Errors = {};
    const thisYear = new Date().getFullYear();
    if (!isValidPlate(plate)) next.plate = 'Type the number plate, like AEX 4321.';
    if (!make.trim()) next.make = 'Type the make, like Toyota.';
    if (!model.trim()) next.model = 'Type the model, like Corolla.';
    const y = year.trim() ? Number(year) : null;
    if (y !== null && (!Number.isInteger(y) || y < 1950 || y > thisYear + 1)) next.year = `Type a year between 1950 and ${thisYear + 1}.`;
    const v = value.trim() ? Number(value.replace(/[$,\s]/g, '')) : null;
    if (v !== null && (!Number.isFinite(v) || v < 0)) next.value = 'Type the value in US dollars, like 7000.';
    const ins = insUntil.trim() ? parseDayMonthYear(insUntil) : null;
    if (insUntil.trim() && !ins) next.ins = 'Type the date as DD/MM/YYYY, like 31/03/2027.';
    const lic = licUntil.trim() ? parseDayMonthYear(licUntil) : null;
    if (licUntil.trim() && !lic) next.lic = 'Type the date as DD/MM/YYYY, like 31/03/2027.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setBusy(true);
    try {
      await onSubmit({
        plate,
        make: make.trim(),
        model: model.trim(),
        year: y,
        value_usd: v,
        current_insurer: insurer.trim() || null,
        insurance_expires_on: ins,
        licence_expires_on: lic,
      });
    } catch (e) {
      setError((e as Error).message || 'Could not save the car. Please try again.');
      setBusy(false);
    }
  }

  const pair = (a: React.ReactNode, b: React.ReactNode) => (
    <Row wrap={!wide} style={{ alignItems: 'flex-start' }}>
      {a}
      {b}
    </Row>
  );

  return (
    <Card style={{ gap: 16 }}>
      <Field
        testID="car-plate"
        label="Number plate"
        placeholder="e.g. AEX 4321"
        autoCapitalize="characters"
        autoCorrect={false}
        value={plate}
        onChangeText={setPlate}
        error={errors.plate}
      />
      {pair(
        <Field testID="car-make" label="Make" placeholder="Toyota" value={make} onChangeText={setMake} error={errors.make} />,
        <Field testID="car-model" label="Model" placeholder="Corolla" value={model} onChangeText={setModel} error={errors.model} />,
      )}
      {pair(
        <Field testID="car-year" label="Year (optional)" placeholder="2015" keyboardType="number-pad" maxLength={4} value={year} onChangeText={setYear} error={errors.year} />,
        <Field
          testID="car-value"
          label="Value in US$ (optional)"
          placeholder="7000"
          keyboardType="numeric"
          value={value}
          onChangeText={setValue}
          error={errors.value}
          hint="Roughly what it would sell for. Used for comprehensive quotes."
        />,
      )}
      <Field
        testID="car-insurer"
        label="Current insurer (optional)"
        placeholder="Who insures this car now?"
        value={insurer}
        onChangeText={setInsurer}
      />
      <Subtitle>When do they run out?</Subtitle>
      <Body muted small>Optional. Look on your insurance certificate and licence disc. We use this to remind you.</Body>
      {pair(
        <Field testID="car-ins-until" label="Insurance valid until" placeholder="DD/MM/YYYY" keyboardType="numbers-and-punctuation" value={insUntil} onChangeText={setInsUntil} error={errors.ins} />,
        <Field testID="car-lic-until" label="ZINARA licence valid until" placeholder="DD/MM/YYYY" keyboardType="numbers-and-punctuation" value={licUntil} onChangeText={setLicUntil} error={errors.lic} />,
      )}
      <ErrorText>{error}</ErrorText>
      <Button testID="car-submit" label={submitLabel} onPress={submit} busy={busy} />
    </Card>
  );
}
