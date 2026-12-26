import { BRAND } from '../brand.ts'

/**
 * The product name, in one place.
 *
 * It is the brand in the shell, the suffix on every route title, and it has to
 * match the title in index.html, which is what a browser shows before React
 * starts. A guard checks that agreement.
 */
export const PRODUCT_NAME = BRAND.name
