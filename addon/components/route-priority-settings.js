import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { inject as service } from '@ember/service';
import { action } from '@ember/object';
import { task } from 'ember-concurrency';

/**
 * Settings for atethat's "fast bud først" (route priority) dispatch strategy: how long a driver
 * already on the same route has the order to themselves, what counts as the same route and time,
 * how many orders a driver may carry, and overrides for each service area.
 *
 * Talks to the API app's `int/v1/atethat/route-priority-settings` endpoints.
 */
export const FIELDS = [
    { key: 'window', unit: 'seconds', min: 5, max: 300 },
    { key: 'pickup_radius', unit: 'metres', min: 50, max: 10000 },
    { key: 'dropoff_radius', unit: 'metres', min: 50, max: 20000 },
    { key: 'time_window', unit: 'minutes', min: 5, max: 240 },
    { key: 'lookback_days', unit: 'days', min: 1, max: 90 },
    { key: 'max_orders', unit: 'orders', min: 1, max: 10 },
];

export function fieldInvalid(field, value) {
    if (value === '' || value === null || value === undefined) {
        return false;
    }
    const number = Number(value);
    return !Number.isInteger(number) || number < field.min || number > field.max;
}

export default class RoutePrioritySettingsComponent extends Component {
    @service fetch;
    @service notifications;
    @service intl;

    @tracked settings = {};
    @tracked areas = [];
    @tracked fallbacks = [];
    @tracked selectedAreaId = null;
    @tracked areaDraft = {};

    fields = FIELDS;

    constructor() {
        super(...arguments);
        this.load.perform();
    }

    get selectedArea() {
        return this.areas.find((area) => area.id === this.selectedAreaId);
    }

    get companyInvalid() {
        return FIELDS.some((field) => fieldInvalid(field, this.settings[field.key]));
    }

    get areaInvalid() {
        return FIELDS.some((field) => fieldInvalid(field, this.areaDraft[field.key]));
    }

    invalid(values, key) {
        return fieldInvalid(
            FIELDS.find((field) => field.key === key),
            values[key]
        );
    }

    apply(response) {
        this.settings = { ...(response.settings ?? {}) };
        this.areas = response.areas ?? [];
        this.fallbacks = response.fallbacks ?? [];
        if (this.selectedAreaId) {
            this.areaDraft = { ...(this.selectedArea?.overrides ?? {}) };
        }
    }

    @task *load() {
        try {
            this.apply(yield this.fetch.get('atethat/route-priority-settings'));
        } catch (error) {
            this.notifications.serverError(error);
        }
    }

    @task *saveCompany() {
        if (this.companyInvalid) {
            return;
        }
        try {
            this.apply(yield this.fetch.post('atethat/route-priority-settings', toPayload(this.settings)));
            this.notifications.success(this.intl.t('settings.dispatch.route-priority.saved'));
        } catch (error) {
            this.notifications.serverError(error);
        }
    }

    @task *saveArea() {
        if (!this.selectedAreaId || this.areaInvalid) {
            return;
        }
        try {
            this.apply(yield this.fetch.post(`atethat/route-priority-settings/areas/${this.selectedAreaId}`, toPayload(this.areaDraft)));
            this.notifications.success(this.intl.t('settings.dispatch.route-priority.area-saved'));
        } catch (error) {
            this.notifications.serverError(error);
        }
    }

    @task *clearArea() {
        if (!this.selectedAreaId) {
            return;
        }
        try {
            this.apply(yield this.fetch.post(`atethat/route-priority-settings/areas/${this.selectedAreaId}`, {}));
            this.areaDraft = {};
            this.notifications.success(this.intl.t('settings.dispatch.route-priority.area-cleared'));
        } catch (error) {
            this.notifications.serverError(error);
        }
    }

    @action setCompany(key, event) {
        this.settings = { ...this.settings, [key]: event.target.type === 'checkbox' ? event.target.checked : event.target.value };
    }

    @action setFallback(value) {
        this.settings = { ...this.settings, fallback: value };
    }

    @action setArea(key, event) {
        this.areaDraft = { ...this.areaDraft, [key]: event.target.value };
    }

    @action selectArea(id) {
        this.selectedAreaId = id;
        this.areaDraft = { ...(this.selectedArea?.overrides ?? {}) };
    }
}

/**
 * Numbers as numbers, empty fields left out so they fall back to the defaults.
 */
export function toPayload(values) {
    const payload = {};
    for (const [key, value] of Object.entries(values ?? {})) {
        if (value === '' || value === null || value === undefined) {
            continue;
        }
        if (key === 'enabled') {
            payload.enabled = Boolean(value);
        } else if (key === 'fallback') {
            payload.fallback = value;
        } else if (FIELDS.some((field) => field.key === key)) {
            payload[key] = Number(value);
        }
    }
    return payload;
}
