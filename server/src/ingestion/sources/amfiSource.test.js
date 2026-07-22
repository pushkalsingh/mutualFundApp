const { mapCategory, cleanSchemeName } = require('./amfiSource');

describe('mapCategory', () => {
  it('maps AMFI cap-based categories directly', () => {
    expect(mapCategory('Equity Scheme - Large Cap Fund', 'HDFC Large Cap Fund')).toBe('Large Cap');
    expect(mapCategory('Equity Scheme - Mid Cap Fund', 'Kotak Midcap Fund')).toBe('Mid Cap');
    expect(mapCategory('Equity Scheme - Small Cap Fund', 'SBI Small Cap Fund')).toBe('Small Cap');
    expect(mapCategory('Equity Scheme - Flexi Cap Fund', 'Parag Parikh Flexi Cap Fund')).toBe('Flexi Cap');
  });

  it('maps ELSS regardless of scheme name', () => {
    expect(mapCategory('Equity Scheme - ELSS', 'Axis ELSS Tax Saver Fund')).toBe('ELSS');
  });

  it('checks Multi Asset before falling through to Hybrid', () => {
    expect(mapCategory('Hybrid Scheme - Multi Asset Allocation', 'ICICI Prudential Multi-Asset Fund')).toBe('Multi Asset');
    expect(mapCategory('Hybrid Scheme - Balanced', 'HDFC Hybrid Equity Fund')).toBe('Hybrid');
  });

  it('infers sectoral/thematic sub-buckets from the scheme name', () => {
    expect(mapCategory('Equity Scheme - Sectoral/ Thematic', 'ICICI Prudential Technology Fund')).toBe('Technology');
    expect(mapCategory('Equity Scheme - Sectoral/ Thematic', 'Nippon India Pharma Fund')).toBe('Pharma & Healthcare');
    expect(mapCategory('Equity Scheme - Sectoral/ Thematic', 'Tata Resources & Energy Fund')).toBe('Power & Energy');
    expect(mapCategory('Equity Scheme - Sectoral/ Thematic', 'ICICI Prudential Banking and Financial Services Fund')).toBe(
      'Sectoral-Thematic',
    );
  });

  it('falls back to Misc for anything unrecognized (debt, index, FoF, etc.)', () => {
    expect(mapCategory('Debt Scheme - Liquid Fund', 'HDFC Liquid Fund')).toBe('Misc');
    expect(mapCategory('', '')).toBe('Misc');
  });
});

describe('cleanSchemeName', () => {
  it('strips trailing plan/option qualifiers', () => {
    expect(cleanSchemeName('HDFC Large Cap Fund - Growth Option - Direct Plan')).toBe('HDFC Large Cap Fund');
    expect(cleanSchemeName('Nippon India Pharma Fund - Direct Plan Growth Plan - Growth Option')).toBe('Nippon India Pharma Fund');
  });

  it('leaves an already-clean name untouched', () => {
    expect(cleanSchemeName('Tata Large Cap Fund')).toBe('Tata Large Cap Fund');
  });
});
