<script setup>
import Navigation from '@/components/Navigation.vue'
</script>

<template>
  <div class="page">
    <Navigation />

    <main class="page-wrapper">
      <slot />
    </main>
  </div>
</template>
