export const fitScale = (frame: number, content: number) =>
  frame > 0 && content > frame ? frame / content : 1;
