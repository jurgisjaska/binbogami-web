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
              <div class="page-pretitle">Workspace</div>
              <h1 class="page-title">{{ $route.meta.title || 'Workspace Settings' }}</h1>
            </div>
          </div>
        </div>
      </div>
      <div class="page-body">
        <div class="container-xl">
          <div class="card">
            <div class="row g-0">
              <div class="col-12 col-md-3 border-end">
                <WorkspaceSidebar />
              </div>
              <div class="col-12 col-md-9 d-flex flex-column min-w-0">
                <slot />
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>
