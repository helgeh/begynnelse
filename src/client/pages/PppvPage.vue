<template>
  <v-sheet class="mx-auto mt-8" max-width="400" rounded="lg">
    <p class="text-h6 pa-2">Videos</p>
    <my-file-list
      ref="videoList"
      v-if="showVideolist"
      @clicked="showVideo"
    ></my-file-list>
  </v-sheet>

  <a href="#" ref="anchor"></a>

  <v-dialog v-model="videoVisible" transition="dialog-bottom-transition">
    <v-sheet class="bg-primary pa-2" min-height="500px" rounded>
      <v-icon
        @click="videoVisible = false"
        icon="mdi-close"
        class="position-absolute top-0 right-0 me-4 mt-4 pa-4 bg-black"
        style="z-index: 999"
      />
      <iframe :src="videoUrl" width="100%" height="500px"></iframe>
    </v-sheet>
  </v-dialog>
</template>

<script setup>
  import { ref, inject, onMounted, onUnmounted } from 'vue'
  import { useBoscoStore } from '../stores/bosco'

  const service = inject('service')
  const bosco = useBoscoStore()
  const videoList = ref(null)
  const showVideolist = ref(true)
  const anchor = ref(null)
  const items = ref([])
  const videoVisible = ref(false)
  const videoUrl = ref('')
  const isAdmin = true

  async function showVideo(data) {
    const item = bosco.videos['a'][data.index]
    // videoUrl.value = item.largeURL
    videoUrl.value = await bosco.loadVideo(item.value)
    videoVisible.value = true
  }

  onMounted(() => {
    bosco.fetchVideos()
      .then(() => {
        videoList.value.load(bosco.videos['a'])
      })
  })

  onUnmounted(() => {
    bosco.destroyVideos()
  })
</script>

<style scoped>
  iframe {
    border: none;
  }
</style>
