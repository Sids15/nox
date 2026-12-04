/** The floating tab bar's geometry, shared with anything that sits just above it (the + button). */
export const TAB_BAR = { height: 62, side: 20 } as const;

/** Distance from the screen's bottom edge to the bar's bottom edge. */
export const tabBarBottom = (safeBottom: number) => Math.max(safeBottom, 20) + 12;

/** Distance from the screen's bottom edge to the bar's top edge. */
export const tabBarTop = (safeBottom: number) => tabBarBottom(safeBottom) + TAB_BAR.height;
