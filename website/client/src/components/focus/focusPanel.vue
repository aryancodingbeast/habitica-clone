<template>
  <section class="focus-panel mb-3">
    <h2 class="h4 mb-0">Focus and quests</h2>
    <task-suggestions />
    <template v-if="focus">
      <div
        v-if="focus.firstLootAt"
        class="mt-3"
      >
        <strong class="focus-badge">First Loot earned</strong>
        <p class="my-2">You completed your starter task and earned its regular XP and gold.</p>
        <button
          v-if="!focus.repeatTaskId"
          type="button"
          class="btn btn-outline-primary"
          :disabled="busy"
          @click="save('/first-loot/repeat')"
        >
          Repeat as a Daily tomorrow
        </button>
      </div>
      <p
        v-else-if="focus.firstLootTaskId"
        class="mt-3 mb-0"
      >
        Complete {{ starterTask ? '“' + starterTask.text + '”' : 'your starter task' }} to earn First Loot.
      </p>
      <div
        v-else-if="user.flags.welcomed"
        class="mt-3"
      >
        <button
          v-if="!showPlanner"
          type="button"
          class="btn btn-primary"
          @click="showPlanner = true"
        >
          Start First Loot
        </button>
        <template v-else>
          <starter-planner
            v-model="starterTasks"
            input-prefix="board-starter"
          />
          <button
            type="button"
            class="btn btn-primary mt-3"
            :disabled="busy || !starterTasks.length"
            @click="save('/first-loot', {tasks: starterTasks})"
          >
            Add selected tasks
          </button>
        </template>
      </div>

      <div
        v-if="focus.comebackEarnedAt"
        class="mt-3"
      >
        <strong class="focus-badge">Comeback Quest complete</strong>
      </div>
      <div
        v-else-if="focus.comebackActive"
        class="mt-3"
      >
        <h3 class="h5">Comeback Quest</h3>
        <p class="mb-0">
          {{ focus.comebackHits }} of 3 actions completed.
          Log progress on at least two different days before {{ comebackDeadline }}.
        </p>
      </div>
      <div
        v-else-if="focus.comebackEligible"
        class="mt-3"
      >
        <h3 class="h5">Comeback Quest</h3>
        <p>Choose three small actions for the next seven days.</p>
        <button
          v-if="!showComeback"
          type="button"
          class="btn btn-primary"
          @click="showComeback = true"
        >
          Plan my comeback
        </button>
        <form
          v-else
          @submit.prevent="save('/comeback', {tasks: comebackTasks, pauseDailyId: pauseDaily ? sourceId : ''})"
        >
          <label for="comeback-source">Start with a task you can make smaller</label>
          <select
            id="comeback-source"
            v-model="sourceId"
            class="form-control mb-2"
            @change="shrinkTask"
          >
            <option value="">Choose an existing task (optional)</option>
            <option
              v-for="task in availableTasks"
              :key="task._id"
              :value="task._id"
            >
              {{ task.text }}
            </option>
          </select>
          <label
            v-if="canPauseSource"
            class="mb-3"
          >
            <input
              v-model="pauseDaily"
              type="checkbox"
            >
            Pause this Daily during the quest
          </label>
          <input
            v-for="index in comebackTasks.length"
            :key="index"
            v-model.trim="comebackTasks[index - 1]"
            class="form-control mb-2"
            required
            maxlength="100"
            :aria-label="`Comeback action ${index}`"
          >
          <button
            type="submit"
            :disabled="busy"
            class="btn btn-primary"
          >
            Start comeback
          </button>
        </form>
      </div>
    </template>
    <p
      v-if="error"
      class="text-danger mt-2 mb-0"
      role="alert"
    >
      {{ error }}
    </p>
  </section>
</template>

<script>
import axios from 'axios';
import { mapState } from '@/libs/store';
import StarterPlanner from './starterPlanner.vue';
import TaskSuggestions from './taskSuggestions.vue';
import { savePlan } from './api';

export default {
  components: { StarterPlanner, TaskSuggestions },
  data () {
    return {
      focus: null,
      showPlanner: false,
      starterTasks: [],
      comebackTasks: [
        'Spend five minutes on my most important task',
        'Write down one obstacle and one next step',
        'Schedule tomorrow’s first focus block',
      ],
      showComeback: false,
      sourceId: '',
      pauseDaily: false,
      busy: false,
      error: '',
    };
  },
  computed: {
    ...mapState({
      revision: 'focusRevision',
      user: 'user.data',
      tasks: 'tasks.data',
    }),
    availableTasks () {
      const { todos = [], dailys = [], habits = [] } = this.tasks || {};
      return [...todos, ...dailys, ...habits].filter(task => !task.completed && task.text);
    },
    canPauseSource () {
      const task = this.availableTasks.find(entry => entry._id === this.sourceId);
      return task?.type === 'daily' && !task.group?.id && !task.challenge?.id;
    },
    starterTask () {
      return this.availableTasks.find(task => task._id === this.focus?.firstLootTaskId);
    },
    comebackDeadline () {
      return new Date(this.focus.comebackEndsAt).toLocaleDateString();
    },
  },
  watch: {
    revision () {
      this.refresh();
    },
  },
  mounted () {
    this.refresh();
  },
  methods: {
    async refresh () {
      const revision = this.revision;
      try {
        const response = await axios.get('/api/v4/focus');
        if (this.revision === revision) this.focus = response.data.data;
      } catch {
        // The task board stays usable if progress is temporarily unavailable.
      }
    },
    shrinkTask () {
      this.pauseDaily = false;
      const task = this.availableTasks.find(entry => entry._id === this.sourceId);
      if (task) this.$set(this.comebackTasks, 0, `Spend five minutes on: ${task.text}`.slice(0, 100));
    },
    async save (path, body) {
      if (this.busy) return;
      this.busy = true;
      this.error = '';
      try {
        this.focus = await savePlan(this.$store, path, body);
      } catch (error) {
        this.error = error.response?.data?.message || 'Could not save your plan. Try again.';
      } finally {
        this.busy = false;
      }
    },
  },
};
</script>

<style scoped lang="scss">
@import '@/assets/scss/colors.scss';

.focus-panel {
  padding: 1rem;
  border: 1px solid $gray-500;
  border-radius: 6px;
  background: $white;
}

.focus-badge {
  color: $purple-300;
  background: $gray-700;
  padding: .3rem .6rem;
  border-radius: 4px;
}
</style>
