import { describe, it, expect, vi } from 'vitest';
import { downloadCsv } from '../csvExport';

describe('csvExport', () => {
  it('generates UTF-8 BOM CSV and triggers anchor download', () => {
    const createObjectURL = vi.fn(() => 'blob:mock-csv');
    const revokeObjectURL = vi.fn();
    globalThis.URL.createObjectURL = createObjectURL;
    globalThis.URL.revokeObjectURL = revokeObjectURL;

    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    downloadCsv(
      'report',
      [
        { label: 'სახელი', key: 'name' },
        { label: 'თანხა', value: (r) => `${r.amount},00` },
      ],
      [{ name: 'გიორგი "ბ"', amount: 120 }]
    );

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    const blobArg = createObjectURL.mock.calls[0][0];
    expect(blobArg).toBeInstanceOf(Blob);
    expect(blobArg.type).toContain('text/csv');
  });
});
