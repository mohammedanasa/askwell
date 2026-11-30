/** A text input in the dashboard's glass style. 16 px text stops iOS zooming in. */
export const inputClass =
  "min-h-11 w-full rounded-control border border-line bg-surface px-3 text-base text-fg " +
  "placeholder:text-muted focus:outline-2 focus:outline-offset-2 focus:outline-fg sm:text-sm";

/** The dashboard's modal dialog. It opens in the top layer, so the page never shifts. */
export const dialogClass =
  "glass m-auto w-[calc(100%-2rem)] max-w-md rounded-panel bg-surface p-6 text-left text-fg " +
  "backdrop:bg-glow backdrop:backdrop-blur-sm";
