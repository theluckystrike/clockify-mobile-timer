import { describe, expect, it, vi } from 'vitest';
import { App } from 'obsidian-test-mocks/obsidian';
import ClockifyMobileTimerPlugin from '../src/main';
import { decimalHours, entrySeconds, formatWait, parseReportSpec, reportMarkdown, taskDescription, type TimeEntry } from '../src/logic';
import manifest from '../manifest.json';

describe('defensive edge cases', () => {
	it('guards NaN and Infinity in decimalHours, entrySeconds, and formatWait', () => {
		expect(decimalHours(Number.NaN)).toBe('0.00');
		expect(decimalHours(Number.POSITIVE_INFINITY)).toBe('0.00');
		expect(decimalHours(-120)).toBe('0.00');

		const running: TimeEntry = {
			id: 'e1',
			workspace_id: 'w1',
			description: 'Test',
			start: '2026-10-10T08:00:00Z',
			stop: null,
			duration: -1,
			project_id: null,
		};
		expect(entrySeconds(running, Number.NaN)).toBe(0);

		const malformed: TimeEntry = { ...running, duration: Number.NaN };
		expect(entrySeconds(malformed, Date.parse('2026-10-10T09:00:00Z'))).toBe(0);

		expect(formatWait(Number.NaN)).toBe('1 s');
		expect(formatWait(Number.POSITIVE_INFINITY)).toBe('1 s');
	});

	it('handles UTF-8 BOM, CRLF, and Windows wikilink paths in taskDescription and parseReportSpec', () => {
		expect(taskDescription('\uFEFF- [ ] Review [[Projects\\Q4\\Budget]]\r')).toBe('Review Budget');
		expect(taskDescription(null as unknown as string)).toBe('');

		expect(parseReportSpec('\uFEFFrange: week\r\nby: day\r\ntitle: Weekly\r\n')).toEqual({
			spec: { range: 'week', by: 'day', title: 'Weekly' },
		});
		expect(parseReportSpec(null as unknown as string)).toEqual({
			spec: { range: 'today', by: 'project', title: '' },
		});
	});

	it('flattens newlines and escapes pipes in reportMarkdown', () => {
		const md = reportMarkdown([{ key: 'Line 1\r\nLine | 2', seconds: 3600, color: null }], 'description');
		expect(md).toContain('| Line 1 Line \\| 2 | 1.00 |');
		expect(md.split('\n')).toHaveLength(4);
	});

	it('stops scheduling saves and chrome updates after onunload', () => {
		const app = App.createConfigured__({});
		const plugin = new ClockifyMobileTimerPlugin(app as never, manifest as never);
		const saveSpy = vi.spyOn(plugin, 'saveData').mockResolvedValue();
		plugin.onunload();
		expect(saveSpy).toHaveBeenCalledTimes(1);
		(plugin as unknown as { scheduleSave(): void }).scheduleSave();
		plugin.refreshChrome();
		plugin.tick();
		expect(saveSpy).toHaveBeenCalledTimes(1);
	});
});
