let screen: string | null = null;

export const setCurrentScreen = (name: string) => {
  screen = name;
};

export const currentScreen = () => screen;
