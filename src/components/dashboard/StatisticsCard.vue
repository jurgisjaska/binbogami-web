<script setup>
import { computed, inject, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'

const countFormatter = new Intl.NumberFormat('en-US')
const percentFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 2
})

const props = defineProps({
  title: {
    type: String,
    required: true
  },
  endpoint: {
    type: String,
    required: true
  },
  icon: {
    type: String,
    default: ''
  },
  avatarClass: {
    type: String,
    default: 'bg-primary-lt'
  },
  to: {
    type: [String, Object],
    default: null
  },
  apiKey: {
    type: String,
    default: 'financeApi'
  }
})

const api = inject(props.apiKey)

const stats = ref(null)
const loading = ref(true)
const error = ref(null)

const load = async () => {
  loading.value = true
  error.value = null

  try {
    const response = await api.get(props.endpoint)
    stats.value = response.data?.data ?? null
  } catch (e) {
    error.value = e.response?.data?.message || `Failed to load ${props.title.toLowerCase()} statistics.`
  } finally {
    loading.value = false
  }
}

const formattedTotal = computed(() => {
  const total = stats.value?.total
  if (typeof total !== 'number' || Number.isNaN(total)) return '—'
  return countFormatter.format(total)
})

const trend = computed(() => {
  const change = Number(stats.value?.change ?? 0)
  const changePercentage = stats.value?.changePercentage
  const hasPercentage = typeof changePercentage === 'number' && !Number.isNaN(changePercentage)

  if (hasPercentage) {
    if (changePercentage > 0) {
      return {
        colorClass: 'text-green',
        icon: 'ti ti-arrow-up',
        label: `+${percentFormatter.format(changePercentage)}%`,
        srPrefix: 'Increased by ',
        tooltip: `${countFormatter.format(stats.value?.currentMonth ?? 0)} added this month vs ${countFormatter.format(stats.value?.previousMonth ?? 0)} last month`
      }
    }
    if (changePercentage < 0) {
      return {
        colorClass: 'text-red',
        icon: 'ti ti-arrow-down',
        label: `${percentFormatter.format(changePercentage)}%`,
        srPrefix: 'Decreased by ',
        tooltip: `${countFormatter.format(stats.value?.currentMonth ?? 0)} added this month vs ${countFormatter.format(stats.value?.previousMonth ?? 0)} last month`
      }
    }
    return {
      colorClass: 'text-secondary',
      icon: 'ti ti-minus',
      label: '0%',
      srPrefix: 'No change, ',
      tooltip: `${countFormatter.format(stats.value?.currentMonth ?? 0)} added this month vs ${countFormatter.format(stats.value?.previousMonth ?? 0)} last month`
    }
  }

  if (change > 0) {
    return {
      colorClass: 'text-green',
      icon: 'ti ti-arrow-up',
      label: `+${countFormatter.format(change)}`,
      srPrefix: 'Increased by ',
      tooltip: `${countFormatter.format(stats.value?.currentMonth ?? 0)} added this month (0 last month)`
    }
  }

  if (change < 0) {
    return {
      colorClass: 'text-red',
      icon: 'ti ti-arrow-down',
      label: countFormatter.format(change),
      srPrefix: 'Decreased by ',
      tooltip: `${countFormatter.format(stats.value?.currentMonth ?? 0)} added this month vs ${countFormatter.format(stats.value?.previousMonth ?? 0)} last month`
    }
  }

  return {
    colorClass: 'text-secondary',
    icon: 'ti ti-minus',
    label: '0%',
    srPrefix: 'No change, ',
    tooltip: `${countFormatter.format(stats.value?.currentMonth ?? 0)} added this month vs ${countFormatter.format(stats.value?.previousMonth ?? 0)} last month`
  }
})

const currentMonthLabel = computed(() => {
  const count = Number(stats.value?.currentMonth ?? 0)
  return `${countFormatter.format(count)} this month`
})

const previousMonthLabel = computed(() => {
  const count = Number(stats.value?.previousMonth ?? 0)
  return `${countFormatter.format(count)} last month`
})

onMounted(() => {
  load()
})

defineExpose({ reload: load })
</script>

<template>
  <article class="card statistics-card">
    <div class="card-body">
      <div class="d-flex align-items-center justify-content-between gap-2 mb-2">
        <h3 class="subheader m-0">
          <RouterLink
            v-if="to"
            :to="to"
            class="text-reset text-decoration-none stretched-link"
          >
            {{ title }}
          </RouterLink>
          <template v-else>{{ title }}</template>
        </h3>
        <span v-if="icon" class="avatar avatar-sm flex-shrink-0" :class="avatarClass" aria-hidden="true">
          <i class="icon statistics-icon" :class="icon"></i>
        </span>
      </div>

      <div
        v-if="loading"
        class="placeholder-glow"
        aria-busy="true"
        :aria-label="`Loading ${title} statistics`"
      >
        <div class="placeholder col-4 h1 mb-2"></div>
        <div class="placeholder col-8"></div>
      </div>

      <div
        v-else-if="error"
        class="d-flex align-items-center justify-content-between gap-2 mt-2"
        role="alert"
      >
        <span class="text-danger small">{{ error }}</span>
        <button
          type="button"
          class="btn btn-sm btn-outline-secondary flex-shrink-0"
          @click="load"
        >
          Retry
        </button>
      </div>

      <template v-else-if="stats">
        <div class="d-flex align-items-baseline">
          <div class="h1 mb-0 me-2 statistics-numeric">{{ formattedTotal }}</div>
          <div class="me-auto">
            <span
              class="d-inline-flex align-items-center lh-1 fw-medium statistics-numeric"
              :class="trend.colorClass"
              :title="trend.tooltip"
            >
              <span class="visually-hidden">{{ trend.srPrefix }}</span>
              {{ trend.label }}
              <i class="icon icon-sm ms-1 statistics-icon" :class="trend.icon" aria-hidden="true"></i>
            </span>
          </div>
        </div>
        <div class="text-secondary mt-2 small statistics-numeric">
          <span>{{ currentMonthLabel }}</span>
          <span class="mx-1" aria-hidden="true">·</span>
          <span>{{ previousMonthLabel }}</span>
        </div>
      </template>
    </div>
  </article>
</template>

<style scoped>
.statistics-card {
  container-type: inline-size;
}

.statistics-card:has(a.stretched-link) {
  transition:
    box-shadow 0.15s ease-in-out,
    border-color 0.15s ease-in-out;
}

.statistics-card:has(a.stretched-link) a:not(.stretched-link),
.statistics-card:has(a.stretched-link) button {
  position: relative;
  z-index: 2;
}

.statistics-card a.stretched-link:focus-visible {
  outline: none;
}

.statistics-card:has(a.stretched-link:focus-visible) {
  outline: 2px solid var(--tblr-primary);
  outline-offset: 2px;
}

.statistics-card:has(a.stretched-link:hover) {
  box-shadow: 0 1px 6px 0 color-mix(in srgb, var(--tblr-body-color) 15%, transparent);
}

.statistics-icon {
  line-height: 1;
}

.statistics-numeric {
  font-variant-numeric: tabular-nums;
}
</style>
