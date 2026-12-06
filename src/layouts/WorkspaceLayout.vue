<script setup>
import Navigation from '@/components/Navigation.vue'
import WorkspaceSidebar from '@/components/workspace/WorkspaceSidebar.vue'
</script>

<template>
  <div class="page">
    <Navigation />

    <main class="page-wrapper">
      <div class="page-header d-print-none">
        <div class="container-xl">
          <div class="row g-2 align-items-center">
            <div class="col">
              <div class="page-pretitle">Workspace Administration</div>
              <h1 class="page-title">{{ $route.meta.title || 'Workspace' }}</h1>
            </div>
          </div>
        </div>
      </div>
      <div class="page-body">
        <div class="container-xl">
          <div class="row g-4">
            <div class="col-12 col-lg-3">
              <WorkspaceSidebar />
            </div>
            <div class="col-12 col-lg-9">
              <slot />
            </div>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>
