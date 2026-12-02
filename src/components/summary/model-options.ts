/** Keeps the current value selectable even when the endpoint's list does not contain it. */
export function modelOptions(value: string, models: string[]): string[] {
  if (value === "" || models.includes(value)) return models
  return [value, ...models]
}
