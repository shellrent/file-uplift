<script setup>
// The default layout with the cover on the home page, and the theme of File Uplift in
// step with the light and dark mode of the site (data-file-uplift-theme on <html>).
import DefaultTheme from 'vitepress/theme'
import { useData } from 'vitepress'
import { onMounted, watch } from 'vue'

const { isDark, page } = useData()
onMounted(() => {
  watch(isDark, dark => {
    document.documentElement.dataset.fileUpliftTheme = dark ? 'dark' : 'light'
  }, { immediate: true })
})
</script>

<template>
  <DefaultTheme.Layout>
    <template #doc-before>
      <template v-if="page.filePath === 'README.md'">
        <!-- The README has no title of its own: the logo is its heading on GitHub. -->
        <h1 class="visually-hidden">File Uplift</h1>
        <img class="site-cover" src="/file-uplift-cover.svg"
          alt="File Uplift, a JavaScript file upload plugin: npm i @shellrent/file-uplift" width="1520" height="540">
      </template>
    </template>
  </DefaultTheme.Layout>
</template>
