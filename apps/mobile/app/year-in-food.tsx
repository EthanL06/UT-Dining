import { PUBLIC_YEAR_CARDS } from '@ut-dining/core/year-in-food';
import { Redirect, Stack } from 'expo-router';
import { StatusBar } from 'react-native';
import { SheetProvider } from 'react-native-actions-sheet';
import { useStoryFrame } from '~/components/yearInFood/storyFrame';
import { YearSkeleton } from '~/components/yearInFood/YearSkeleton';
import { YearStory } from '~/components/yearInFood/YearStory';
import { useYearFonts } from '~/hooks/useYearFonts';
import { useYearInFoodSwitch, useYourYear } from '~/hooks/useYearInFood';
import { yearStoryView } from '~/utils/yearInFoodView';

export default function YearInFoodScreen() {
  const frame = useStoryFrame();
  const view = yearStoryView({
    feature: useYearInFoodSwitch(),
    fonts: useYearFonts(),
    you: useYourYear(),
  });

  const body = () => {
    switch (view.kind) {
      case 'off':
        return <Redirect href="/" />;
      case 'loading':
        return <YearSkeleton frame={frame} segments={PUBLIC_YEAR_CARDS.map((card) => card.id)} />;
      case 'ready':
        return <YearStory cards={view.cards} />;
    }
  };

  return (
    <SheetProvider context="year">
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar barStyle="light-content" />
      {body()}
    </SheetProvider>
  );
}
