// One shared reading of the "reduce motion" setting. It is a live MediaQueryList, so code reads
// reduceMotion.matches at the moment it animates: turning the setting on or off applies without a reload.
export const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

/** The scroll behaviour to pass to scrollIntoView / scrollTo: instant when the device asks for less motion. */
export const scrollBehavior = () => (reduceMotion.matches ? 'auto' : 'smooth');
