/** A small raindrop marking a wet day. Inherits its size from the text around it. */
export function RainDrop({ label = "Raindrop" }: { label?: string }) {
  return (
    <svg className="drop" viewBox="0 0 10 13" role="img" aria-label={label}>
      <path d={DROP_PATH} />
    </svg>
  );
}

/** The drop's outline in a 10 by 13 box, for drawing it inside other charts. */
export const DROP_PATH = "M5 0C5 0 0 6 0 8.5a5 4.5 0 0 0 10 0C10 6 5 0 5 0Z";
