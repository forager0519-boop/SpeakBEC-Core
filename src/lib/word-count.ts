export function wordCount(value: string) {
  return value.match(/[A-Za-z0-9]+(?:['’\-][A-Za-z0-9]+)*/g)?.length || 0;
}

