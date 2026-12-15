'use client'

/**
 * Single entry point for GSAP. Plugins are registered once, only in the browser.
 * Import GSAP from here, never from 'gsap' directly, so registration and future configuration stay central.
 * License: GSAP Standard "No Charge" License (Webflow), see docs/design/motion-architecture.md.
 */
import { useGSAP } from '@gsap/react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger, useGSAP)
  // Avoid refresh storms when mobile browser toolbars show/hide.
  ScrollTrigger.config({ ignoreMobileResize: true })
}

export { gsap, ScrollTrigger, useGSAP }
