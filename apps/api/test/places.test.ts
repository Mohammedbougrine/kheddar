import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OTHER_QUARTER, QUARTERS, mapsUrl, nearestQuarter, parsePlace, placeFromPoint, placeLabel, withQuarter } from '@kheddar/shared';

const agdal = { lat: 33.9985, lng: -6.854, accuracy: 15 };

test('position : quartier le plus proche, hors zone, position imprécise', () => {
  assert.equal(new Set(QUARTERS.map((q) => q.id)).size, QUARTERS.length);
  assert.deepEqual(placeFromPoint(agdal), { zone: 'RABAT', quarter: 'RABAT_AGDAL', point: agdal });
  // De part et d'autre du Bouregreg, la ville (donc les frais) change.
  assert.equal(nearestQuarter({ lat: 34.0219, lng: -6.8277 })?.zone, 'RABAT'); // Tour Hassan
  assert.equal(nearestQuarter({ lat: 34.0395, lng: -6.8205 })?.zone, 'SALE');
  assert.equal(nearestQuarter({ lat: 33.9287, lng: -6.9066 })?.zone, 'TEMARA');
  assert.equal(nearestQuarter({ lat: 34.261, lng: -6.5802 })?.zone, 'KENITRA');
  assert.equal(placeFromPoint({ lat: 33.57, lng: -7.59, accuracy: 5 }), null); // Casablanca
  assert.deepEqual(placeFromPoint({ ...agdal, accuracy: 3000 }), { zone: 'RABAT', quarter: 'RABAT_AGDAL' });
});

test('changer de quartier : la position est gardée tout près, oubliée plus loin', () => {
  const p = placeFromPoint(agdal);
  assert.deepEqual(withQuarter(p, 'RABAT', 'RABAT_AKKARI').point, agdal);
  assert.equal(withQuarter(p, 'RABAT', 'RABAT_HAY_RIAD').point, undefined);
  assert.deepEqual(withQuarter(p, 'RABAT', OTHER_QUARTER).point, agdal);
  assert.equal(withQuarter(p, 'SALE', OTHER_QUARTER).point, undefined);
});

test('lieu enregistré, libellé et lien de carte', () => {
  assert.equal(parsePlace(null), null);
  assert.equal(parsePlace('{"zone":"RABAT","quarter":"SALE_BETTANA"}'), null);
  assert.equal(parsePlace('{"zone":"SALE","quarter":"SALE_BETTANA"}')?.zone, 'SALE');
  assert.equal(placeLabel({ zone: 'SALE', quarter: 'SALE_BETTANA' }, 'fr'), 'Bettana, Salé');
  assert.equal(placeLabel({ zone: 'SALE' }, 'ar'), 'سلا');
  assert.match(mapsUrl({ line: '1 rue A', zone: 'RABAT', location: agdal }), /33\.9985%2C-6\.854$/);
  assert.match(mapsUrl({ line: '1 rue A', zone: 'RABAT' }), /1%20rue%20A%2C%20Rabat$/);
});
