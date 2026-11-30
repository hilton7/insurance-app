import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { AccountButton } from '../../../components/AccountButton';
import { Body, Button, Card, ErrorText, Loading, Plate, Row, Screen, StatusPill, Title } from '../../../components/ui';
import { APP } from '../../../config';
import { statusLine } from '../../../lib/status';
import { useCatalog } from '../../../lib/payments';
import { useCar } from '../../../lib/useCars';
import { formatPlate, todayIso, validityState } from '../../../lib/validation';
import { fonts, radius, useColors, useIsWide } from '../../../theme';

export default function CarHome() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { car, error } = useCar(id);
  const wide = useIsWide();
  const catalog = useCatalog();

  if (error) return <Screen back><ErrorText>{error}</ErrorText></Screen>;
  if (car === undefined) return <Loading />;
  if (car === null)
    return (
      <Screen back>
        <Title>Car not found</Title>
        <Button label="Back to my cars" onPress={() => router.replace('/')} />
      </Screen>
    );

  const today = todayIso();
  const hasInsurer = !!car.insurer_id && !!car.cover;
  const go = (mode: 'licence' | 'renew' | 'both') => router.push({ pathname: '/cars/[id]/pay', params: { id: car.id, mode } });

  return (
    <Screen back width="wide" right={<AccountButton />}>
      <Stack.Screen options={{ title: `${formatPlate(car.plate)} · ${APP.name}` }} />
      <Row style={{ justifyContent: 'space-between', alignItems: 'center' }} wrap>
        <View style={{ gap: 6 }}>
          <Plate plate={car.plate} big />
          <Body muted>
            {car.make} {car.model}
            {car.year ? ` · ${car.year}` : ''}
          </Body>
        </View>
        <Button kind="ghost" label="Edit car" testID="edit-car" onPress={() => router.push({ pathname: '/cars/[id]/edit', params: { id: car.id } })} />
      </Row>

      <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
        <StatusBox
          label="Insurance"
          iso={car.insurance_expires_on}
          detail={car.current_insurer ?? 'No insurer added'}
          today={today}
        />
        <StatusBox label="ZINARA + radio licence" iso={car.licence_expires_on} detail={catalog?.classes.find((c) => c.id === car.vehicle_class)?.name ?? 'Light vehicle'} today={today} />
      </View>

      <View style={{ flexDirection: wide ? 'row' : 'column', flexWrap: wide ? 'wrap' : 'nowrap', gap: 12 }}>
        <Tile n={1} title="Pay ZINARA and radio licence" text="Renew both licences together" onPress={() => go('licence')} wide={wide} />
        <Tile
          n={2}
          title="Pay my insurance"
          text={hasInsurer ? `Renew with ${car.current_insurer}` : car.current_insurer ? `${car.current_insurer} isn\u2019t listed yet. Compare quotes instead` : 'Add your insurer first (Edit car)'}
          onPress={() => go('renew')}
          disabled={!hasInsurer}
          wide={wide}
        />
        <Tile n={3} title="Do both at once" text="Licence and insurance in one payment" onPress={() => go('both')} disabled={!hasInsurer} hero wide={wide} />
        <Tile
          n={4}
          title="See other quotes"
          text={`Compare insurers for your ${car.make} ${car.model}`}
          onPress={() => router.push({ pathname: '/cars/[id]/quotes', params: { id: car.id } })}
          wide={wide}
        />
      </View>
      <Button testID="car-documents" kind="ghost" label="My documents for this car" onPress={() => router.push({ pathname: '/documents', params: { car: car.id } })} />
    </Screen>
  );
}

function StatusBox({ label, iso, detail, today }: { label: string; iso: string | null; detail: string; today: string }) {
  return (
    <Card style={{ flexGrow: 1, flexBasis: 240 }}>
      <Body muted small style={{ fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 }}>
        {label}
      </Body>
      <StatusPill state={validityState(iso, today)} />
      <Body style={{ fontWeight: '700' }}>{statusLine(iso, today)}</Body>
      <Body muted small>{detail}</Body>
    </Card>
  );
}

function Tile(props: { n: number; title: string; text: string; onPress: () => void; disabled?: boolean; hero?: boolean; wide: boolean }) {
  const c = useColors();
  const { n, title, text, onPress, disabled, hero, wide } = props;
  const bg = hero ? c.brand : c.surface;
  const fg = hero ? c.brandInk : c.fg;
  return (
    <Pressable
      testID={`option-${n}`}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      onPress={disabled ? undefined : onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => ({
        flexGrow: 1,
        flexBasis: wide ? 240 : undefined,
        minHeight: 110,
        padding: 16,
        gap: 6,
        borderRadius: radius.lg,
        borderWidth: 1.5,
        borderColor: hovered && !disabled ? c.brand : hero ? c.brand : c.line,
        backgroundColor: bg,
        opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
      })}
    >
      <Text style={{ color: hero ? c.brandInk : c.brand, fontWeight: '800', fontSize: 13 }}>{n}</Text>
      <Text style={{ color: fg, fontWeight: '800', fontSize: 17, fontFamily: fonts.display }}>{title}</Text>
      <Text style={{ color: hero ? fg : c.muted, fontSize: 14 }}>{text}</Text>
    </Pressable>
  );
}
