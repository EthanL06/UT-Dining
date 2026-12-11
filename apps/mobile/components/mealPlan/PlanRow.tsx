import { conflictText } from '@ut-dining/core';
import { Link, router } from 'expo-router';
import { Minus, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { InputAccessoryView, Keyboard, Pressable, View } from 'react-native';
import { AllergyWarning } from '~/components/allergies/AllergyWarning';
import { formatGrams, formatNumber } from '~/components/mealPlan/format';
import { CountUpText } from '~/components/motion/CountUpText';
import { RollingNumber } from '~/components/motion/RollingNumber';
import { Button } from '~/components/ui/Button';
import { Image } from '~/components/ui/Image';
import { PressableScale } from '~/components/ui/PressableScale';
import { Divider, RowSeparator } from '~/components/ui/Separator';
import { Text, TextInput } from '~/components/ui/Text';
import { ALLERGEN_ICONS } from '~/data/AllergenInfo';
import { useAllergenConflict } from '~/hooks/useAllergenConflict';
import { type MealPlanItem, useMealPlanStore } from '~/store/useMealPlanStore';
import { haptics } from '~/utils/haptics';
import { MAX_SERVINGS, parseServings, servingsLabel } from '~/utils/servings';
import { useTheme } from '~/utils/theme';

const STEPPER_HEIGHT = 36;
const STEPPER_BUTTON = {
  width: 44,
  height: STEPPER_HEIGHT,
  alignItems: 'center',
  justifyContent: 'center',
} as const;
const STEPPER_VALUE_WIDTH = 38;
const STEPPER_WIDTH = 44 * 2 + STEPPER_VALUE_WIDTH + 2;
const STEPPER_SLOP = { top: 4, bottom: 4, left: 0, right: 0 };

type NutrientKey = 'calories' | 'protein' | 'total_carbohydrates' | 'total_fat';

const amount = (item: MealPlanItem, key: NutrientKey) =>
  (Number.parseFloat(String(item.nutrition?.[key] ?? 0)) || 0) * (item.quantity || 1);

export const PlanRow = ({
  item,
  date,
  editable,
  isFirst,
  onRemove,
}: {
  item: MealPlanItem;
  date: string;
  editable: boolean;
  isFirst: boolean;
  onRemove: (item: MealPlanItem) => void;
}) => {
  const theme = useTheme();
  const updateQuantity = useMealPlanStore((state) => state.updateMealPlanItemQuantity);
  const quantity = item.quantity || 1;
  const allergens = Object.entries(item.allergens || {}).filter(([, value]) => value);
  const conflict = useAllergenConflict(item.allergens);
  const [stepperAt, setStepperAt] = useState<{ top: number; left: number } | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const accessoryID = `meal-plan-servings-${item.id}`;

  const step = (delta: number) => {
    const next = Math.round((quantity + delta) * 100) / 100;
    if (next <= 0) {
      onRemove(item);
      return;
    }
    haptics.tap();
    updateQuantity(item.id, Math.min(next, MAX_SERVINGS), date);
  };

  const commitDraft = (text: string) => {
    setDraft(null);
    const entry = parseServings(text);
    switch (entry.kind) {
      case 'keep':
        return;
      case 'remove':
        onRemove(item);
        return;
      case 'set':
        if (entry.quantity !== quantity) {
          haptics.tap();
          updateQuantity(item.id, entry.quantity, date);
        }
        return;
    }
  };

  const href = {
    pathname: '/food/[food]' as const,
    params: {
      food: item.name,
      menu: item.menuName,
      category: item.categoryName,
      location: item.locationName,
      favorite: 'false',
      date,
    },
  };

  const label = [
    item.name,
    `${formatNumber(amount(item, 'calories'))} kcal`,
    quantity !== 1 ? servingsLabel(quantity) : null,
    conflictText(conflict),
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <View testID="meal-plan-item">
      <View
        accessible
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityActions={[
          { name: 'activate' },
          ...(editable
            ? [
                { name: 'increment', label: 'Add one serving' },
                { name: 'decrement', label: 'Remove one serving' },
                { name: 'remove', label: 'Remove from Meal Plan' },
              ]
            : []),
        ]}
        onAccessibilityAction={({ nativeEvent }) => {
          if (nativeEvent.actionName === 'activate') router.push(href);
          if (nativeEvent.actionName === 'increment') step(1);
          if (nativeEvent.actionName === 'decrement') step(-1);
          if (nativeEvent.actionName === 'remove') onRemove(item);
        }}
      >
        <Link href={href} asChild>
          <Link.Trigger>
            <Pressable>
              {({ pressed }) => (
                <View
                  className="min-h-[64px] flex-row items-center gap-x-3 px-4 py-2.5"
                  style={{ backgroundColor: pressed ? theme.fill : theme.card }}
                >
                  {!isFirst && <RowSeparator />}
                  <View className="flex-1">
                    <Text variant="callout" numberOfLines={2}>
                      {item.name}
                    </Text>
                    <View className="flex-row flex-wrap items-center gap-x-1.5 gap-y-[3px]">
                      <Text variant="footnote" tone="secondary">
                        {formatGrams(amount(item, 'protein'))} protein ·{' '}
                        {formatGrams(amount(item, 'total_carbohydrates'))} carbs ·{' '}
                        {formatGrams(amount(item, 'total_fat'))} fat
                      </Text>
                      {allergens.length > 0 && (
                        <View className="flex-row items-center gap-x-1.5">
                          {allergens.map(([key]) => (
                            <Image
                              key={key}
                              source={ALLERGEN_ICONS[key as keyof typeof ALLERGEN_ICONS]}
                              className="size-[15px] rounded-full"
                              contentFit="contain"
                            />
                          ))}
                        </View>
                      )}
                    </View>
                    <AllergyWarning conflict={conflict} />
                  </View>
                  <View
                    className="items-end gap-y-1"
                    onLayout={({ nativeEvent: { layout } }) =>
                      setStepperAt({
                        top: layout.y + layout.height - STEPPER_HEIGHT,
                        left: layout.x + layout.width - STEPPER_WIDTH,
                      })
                    }
                  >
                    <CountUpText
                      variant="subheadline"
                      emphasized
                      value={amount(item, 'calories')}
                      format={formatNumber}
                    />
                    {editable ? (
                      <View style={{ width: STEPPER_WIDTH, height: STEPPER_HEIGHT }} />
                    ) : (
                      <Text variant="footnote" tone="secondary" testID="meal-plan-quantity">
                        {servingsLabel(quantity)}
                      </Text>
                    )}
                  </View>
                </View>
              )}
            </Pressable>
          </Link.Trigger>
          <Link.Preview />
          {editable && (
            <Link.Menu>
              <Link.MenuAction icon="trash" destructive onPress={() => onRemove(item)}>
                Remove from Meal Plan
              </Link.MenuAction>
            </Link.Menu>
          )}
        </Link>
      </View>
      {editable && stepperAt && (
        <View
          testID="meal-plan-stepper"
          style={{
            position: 'absolute',
            top: stepperAt.top,
            left: stepperAt.left,
            width: STEPPER_WIDTH,
            height: STEPPER_HEIGHT,
            flexDirection: 'row',
            alignItems: 'center',
            borderRadius: STEPPER_HEIGHT / 2,
            borderCurve: 'continuous',
            backgroundColor: theme.fill,
          }}
        >
          <PressableScale
            testID="meal-plan-decrement"
            accessibilityRole="button"
            accessibilityLabel={quantity <= 1 ? 'Remove from Meal Plan' : 'Remove one serving'}
            hitSlop={STEPPER_SLOP}
            onPress={() => step(-1)}
            style={STEPPER_BUTTON}
          >
            <Minus size={16} color={theme.label} />
          </PressableScale>
          <Divider vertical thickness={1} length={18} />
          {draft === null ? (
            <PressableScale
              testID="meal-plan-quantity-button"
              accessibilityRole="button"
              accessibilityLabel={`${servingsLabel(quantity)}, set servings`}
              hitSlop={STEPPER_SLOP}
              onPress={() => setDraft(String(quantity))}
              style={{
                width: STEPPER_VALUE_WIDTH,
                height: STEPPER_HEIGHT,
                justifyContent: 'center',
              }}
            >
              <RollingNumber
                value={quantity}
                variant="subheadline"
                emphasized
                testID="meal-plan-quantity"
                style={{ textAlign: 'center' }}
              />
            </PressableScale>
          ) : (
            <TextInput
              testID="meal-plan-quantity-input"
              accessibilityLabel="Servings"
              value={draft}
              onChangeText={setDraft}
              onEndEditing={({ nativeEvent }) => commitDraft(nativeEvent.text)}
              autoFocus
              selectTextOnFocus
              keyboardType="decimal-pad"
              inputAccessoryViewID={accessoryID}
              maxLength={5}
              variant="subheadline"
              emphasized
              style={{
                width: STEPPER_VALUE_WIDTH,
                height: STEPPER_HEIGHT,
                padding: 0,
                textAlign: 'center',
                fontVariant: ['tabular-nums'],
              }}
            />
          )}
          <Divider vertical thickness={1} length={18} />
          <PressableScale
            testID="meal-plan-increment"
            accessibilityRole="button"
            accessibilityLabel="Add one serving"
            hitSlop={STEPPER_SLOP}
            onPress={() => step(1)}
            style={STEPPER_BUTTON}
          >
            <Plus size={16} color={theme.label} />
          </PressableScale>
        </View>
      )}
      {draft !== null && (
        <InputAccessoryView nativeID={accessoryID} backgroundColor={theme.card}>
          <View className="flex-row justify-end px-2 py-1.5">
            <Button
              label="Done"
              variant="plain"
              size="sm"
              testID="meal-plan-servings-done"
              onPress={Keyboard.dismiss}
            />
          </View>
        </InputAccessoryView>
      )}
    </View>
  );
};
