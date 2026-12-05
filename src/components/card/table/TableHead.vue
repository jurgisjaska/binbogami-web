<script setup></script>

<template>
  <thead>
    <tr>
      <th class="w-1">
        <slot name="select" />
      </th>
      <slot />
      <th class="w-1"></th>
    </tr>
  </thead>
</template>
