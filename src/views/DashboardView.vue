<script setup>
import StatisticsCard from '@/components/dashboard/StatisticsCard.vue'

const STATISTICS_WIDGETS = [
  {
    key: 'categories',
    title: 'Categories',
    endpoint: '/v1/categories/statistics',
    icon: 'ti ti-tags',
    avatarClass: 'bg-primary-lt',
    to: { name: 'categories' }
  },
  {
    key: 'locations',
    title: 'Locations',
    endpoint: '/v1/locations/statistics',
    icon: 'ti ti-map-pin',
    avatarClass: 'bg-green-lt',
    to: { name: 'locations' }
  }
]
</script>

<template>
  <div class="dashboard">
    <section aria-label="Statistics">
      <div class="row row-deck row-cards">
        <div
          v-for="widget in STATISTICS_WIDGETS"
          :key="widget.key"
          class="col-sm-6 col-lg-3"
        >
          <StatisticsCard
            :title="widget.title"
            :endpoint="widget.endpoint"
            :icon="widget.icon"
            :avatar-class="widget.avatarClass"
            :to="widget.to"
          />
        </div>
      </div>
    </section>
  </div>
</template>
