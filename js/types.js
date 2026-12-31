/**
 * Shared type definitions. This file has no runtime code.
 *
 * @typedef {{repo?: string, language?: string, builtFor?: string, demo?: string}} UnderTheLid
 *
 * @typedef {object} Memory
 * @property {string} id
 * @property {string} date
 * @property {string} [endDate]
 * @property {string} month
 * @property {string} dateType
 * @property {string} title
 * @property {string} claim
 * @property {string[]} receipts
 * @property {UnderTheLid} [underTheLid]
 * @property {string} [honestNote]
 *
 * @typedef {'QUARANTINED' | 'DENIED' | 'FROZEN' | 'HELD'} Verdict
 *
 * @typedef {object} Attack
 * @property {string} id
 * @property {boolean} simulated
 * @property {string} label
 * @property {string} document
 * @property {string} hidden
 * @property {Verdict} verdict
 *
 * @typedef {{date: string, contributions: number}} BusyDay
 *
 * @typedef {object} Stats
 * @property {number} githubContributions
 * @property {number} activeDays
 * @property {string} firstDay
 * @property {Record<string, number>} byMonth
 * @property {BusyDay[]} busiestDays
 * @property {string} source
 * @property {string} note
 *
 * @typedef {{architecture: string, blocked: number, bounded: number, breached: number}} BenchmarkRow
 *
 * @typedef {object} Archive
 * @property {string} snapshot
 * @property {{name: string, github: string, x: string}} profile
 * @property {Stats} stats
 * @property {Memory[]} memories
 * @property {{label: string, source: string, note: string, rows: BenchmarkRow[]}} benchmark
 * @property {{quote: string, date: string, source: string}[]} lessons
 * @property {Attack[]} attacks
 *
 * @typedef {{archive: string, memories: Record<string, string>}} Manifest
 */

export {};
