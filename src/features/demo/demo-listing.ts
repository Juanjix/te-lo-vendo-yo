import { DEMO_PHOTO_CREDITS, type DemoListingCredits } from './photo-credits'

/**
 * Demonstration listings (fictitious data, photos from Wikimedia Commons) are recognised by the
 * title prefix the showcase dataset gives them. They are marked as examples everywhere they are
 * shown and they never offer a way to contact anybody about them.
 */
export const DEMO_TITLE_PREFIX = 'Demo · '

export const isDemoTitle = (title: string) => title.startsWith(DEMO_TITLE_PREFIX)

export const demoCreditsFor = (title: string): DemoListingCredits | undefined =>
  DEMO_PHOTO_CREDITS.find((c) => c.title === title)

export const DEMO_CREDITS_PATH = '/creditos'
