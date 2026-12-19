import { describe, it, expect, beforeEach } from 'vitest';
import { buildPageSeoConfig, applyPageSeo } from '../seo';

describe('seo', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.title = '';
  });

  it('marks private pages as noindex and strips canonical/jsonLd', () => {
    const cfg = buildPageSeoConfig({ activePage: 'dashboard' });
    expect(cfg.robots).toBe('noindex, nofollow');
    expect(cfg.canonicalUrl).toBe('');
    expect(cfg.jsonLd).toBeNull();
  });

  it('builds structured Course + BreadcrumbList JSON-LD for course-detail', () => {
    const cfg = buildPageSeoConfig({
      activePage: 'course-detail',
      selectedCourse: {
        title: 'React Mastery',
        slug: 'react-mastery',
        description: '<p>Learn modern React</p>',
        price: 199,
        averageRating: 4.9,
        ratingsCount: 25,
        instructorName: 'Davit',
      },
    });

    expect(cfg.robots).toContain('index, follow');
    expect(cfg.title).toContain('React Mastery');
    expect(cfg.canonicalUrl).toContain('/courses/react-mastery');
    expect(cfg.jsonLd['@graph'][0]['@type']).toBe('Course');
    expect(cfg.jsonLd['@graph'][0].offers.price).toBe(199);
    expect(cfg.jsonLd['@graph'][1]['@type']).toBe('BreadcrumbList');
  });

  it('applies meta tags, canonical link, and JSON-LD script to document head', () => {
    const cfg = buildPageSeoConfig({ activePage: 'home' });
    applyPageSeo(cfg);

    expect(document.documentElement.lang).toBe('ka');
    expect(document.title).toContain('UnarAi');
    expect(document.head.querySelector('meta[name="description"]')?.getAttribute('content')).toBeTruthy();
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBeTruthy();
    expect(document.getElementById('unarai-page-jsonld')?.textContent).toContain('EducationalOrganization');
  });
});
