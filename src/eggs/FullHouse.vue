<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { hush, sfx } from '../audio/sfx'
import OverlayShell from '../components/OverlayShell.vue'
import Portrait from '../components/Portrait.vue'
import { useSession } from '../composables/useSession'
import { splitName } from '../utils/unitPresentation'

/** Every asset on every banner has been summoned. Nobody expected that, so there are credits. */
defineEmits<{ close: [] }>()
const session = useSession()

const cast = computed(() => session.drawnUnits.value)
const base = (name: string) => splitName(name).base

const teams = computed(() =>
  session.state.players
    .map((player) => ({
      player,
      names: (session.drawsByPlayer.value.get(player.id) ?? []).flatMap((d) => {
        const unit = session.unitById.value.get(d.unitId)
        return unit ? [base(unit.name)] : []
      }),
    }))
    .filter((team) => team.names.length),
)
const lost = computed(() =>
  session.state.draws.filter((d) => d.lost).flatMap((d) => {
    const unit = session.unitById.value.get(d.unitId)
    return unit ? [{ name: base(unit.name), round: d.lost }] : []
  }),
)

const CREW = [
  ['Stunts', 'Whoever was closest'],
  ['Catering', 'Senshi'],
  ['Lighting', 'On a timer'],
  ['Dice', 'Fair, reportedly'],
  ['Pity', 'Decorative'],
  ['Legal', 'Asked not to be named'],
  ['Mops', 'Season 41 Mop Team, all shifts'],
  ['Horses', 'Eighteen, all of them saints'],
]

onMounted(sfx.credits)
onBeforeUnmount(() => hush('music', 0.8))
</script>

<template>
  <OverlayShell label="Full house" :z="95" backdrop="solid" sticky @close="$emit('close')">
    <div class="house">
      <div class="wall" aria-hidden="true">
        <span v-for="(unit, i) in cast" :key="unit.id" :style="{ '--i': i }"><Portrait :unit="unit" :zoom="0.6" :level="46" /></span>
      </div>

      <div class="reel">
        <div class="roll" :style="{ '--long': `${34 + cast.length * 0.35}s` }">
          <h2>Full house</h2>
          <p class="lead">{{ cast.length }} assets, all of them summoned. The sponsors have stopped answering the phone.</p>

          <section v-for="team in teams" :key="team.player.id">
            <h3>{{ team.player.name || 'Unnamed' }}<small v-if="team.player.className">as the {{ team.player.className }}</small></h3>
            <p class="names">{{ team.names.join(', ') }}</p>
          </section>

          <section v-if="lost.length">
            <h3>In order of disappearance</h3>
            <p class="names">{{ lost.map((l) => `${l.name} (round ${l.round})`).join(', ') }}</p>
          </section>

          <dl>
            <template v-for="[job, who] in CREW" :key="job"><dt>{{ job }}</dt><dd>{{ who }}</dd></template>
          </dl>

          <p class="lead">No assets were refunded in the making of this season.</p>
          <p class="small">Any resemblance to survivors, living or dead, is a coincidence. There are no survivors.</p>
        </div>
      </div>

      <button class="btn btn-primary leave" type="button" @click="$emit('close')">Back to the show</button>
    </div>
  </OverlayShell>
</template>

<style scoped>
.house {
  position: relative;
  height: 100%;
  overflow: hidden;
}

.wall {
  position: absolute;
  inset: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(max(5.5rem, 6.6vw), 1fr));
  align-content: center;
  opacity: 0.5;
}

.wall span {
  aspect-ratio: 1;
  animation: light 0.6s calc(var(--i) * 45ms) both;
}

@keyframes light {
  from {
    opacity: 0;
    filter: brightness(4);
  }
}

.reel {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: radial-gradient(ellipse 46rem 90% at 50% 50%, rgba(2, 5, 14, 0.94) 55%, rgba(2, 5, 14, 0.35));
  mask-image: linear-gradient(transparent, #000 14% 82%, transparent);
}

.roll {
  width: min(42rem, 90vw);
  margin: 0 auto;
  text-align: center;
  animation: roll var(--long) linear 0.8s both;
}

.reel:hover .roll {
  animation-play-state: paused;
}

@keyframes roll {
  from {
    transform: translateY(38vh);
  }
  to {
    transform: translateY(calc(-100% + 62vh));
  }
}

h2 {
  font-size: clamp(3rem, 11vw, 8rem);
  font-weight: 900;
  line-height: 0.9;
  text-transform: uppercase;
  color: var(--gold-text);
  text-shadow: 0 0 60px var(--r5);
}

h3 {
  font-size: 2rem;
  font-weight: 900;
  color: var(--text);
}

h3 small {
  display: block;
  margin-top: 0.2rem;
  font-family: var(--ui);
  font-size: 1rem;
  font-weight: 500;
  color: var(--text-dim);
}

section {
  margin-top: 3.5rem;
}

.lead {
  margin: 1.2rem auto 0;
  font-size: 1.3rem;
  font-weight: 600;
  text-wrap: balance;
}

.names {
  margin-top: 0.7rem;
  font-size: 1.1rem;
  line-height: 1.7;
  color: var(--gold-text);
  text-wrap: pretty;
}

dl {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem 1.4rem;
  margin: 4.5rem 0;
}

dt {
  text-align: right;
  color: var(--text-dim);
}

dd {
  text-align: left;
  font-weight: 600;
}

.small {
  margin-top: 1.5rem;
  color: var(--text-dim);
}

.leave {
  position: absolute;
  right: var(--gutter);
  bottom: var(--gutter);
}

/* Nothing rolls, so it reads as a page instead. */
@media (prefers-reduced-motion: reduce) {
  .reel {
    overflow-y: auto;
  }
  .roll {
    padding: 14vh 0 24vh;
    animation: none;
  }
}
</style>
