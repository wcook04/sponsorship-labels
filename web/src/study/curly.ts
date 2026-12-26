/** The replies and requests are recorded with straight quotation marks. The page sets them curly, as the paper does. */
export const curly = (s: string): string => s.replaceAll("'", "’").replace(/(^|[\s([])"/g, "$1“").replaceAll('"', "”");
