import { module, test } from 'qunit';
import { FIELDS, fieldInvalid, toPayload } from '@fleetbase/fleetops-engine/components/route-priority-settings';

module('Unit | Component | route-priority-settings', function () {
    const field = (key) => FIELDS.find((f) => f.key === key);

    test('every setting the API accepts has a field', function (assert) {
        assert.deepEqual(
            FIELDS.map((f) => f.key),
            ['window', 'pickup_radius', 'dropoff_radius', 'time_window', 'lookback_days', 'max_orders']
        );
    });

    test('empty is allowed, out of range and fractions are not', function (assert) {
        assert.false(fieldInvalid(field('window'), ''));
        assert.false(fieldInvalid(field('window'), null));
        assert.false(fieldInvalid(field('window'), '30'));
        assert.true(fieldInvalid(field('window'), '4'));
        assert.true(fieldInvalid(field('window'), '301'));
        assert.true(fieldInvalid(field('max_orders'), '1.5'));
        assert.true(fieldInvalid(field('pickup_radius'), 'abc'));
    });

    test('payload sends numbers and leaves out empty fields', function (assert) {
        assert.deepEqual(toPayload({ window: '45', max_orders: '', pickup_radius: '300', enabled: true, fallback: 'broadcast', unknown: 1 }), {
            window: 45,
            pickup_radius: 300,
            enabled: true,
            fallback: 'broadcast',
        });
        assert.deepEqual(toPayload({}), {});
    });
});
