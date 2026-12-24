import { createFileRoute } from '@tanstack/react-router'
import { EXPERIMENTS, statusOf } from '~/content/experiments'
import { bytes, when } from '~/lib/format'
import { WorkspaceProvider, useWorkspace } from '~/lib/workspace'
import { Backup } from '~/components/Backup'
import { Experiments, useCustomExperiments, useExperimentLog } from '~/components/Experiments'
import { Facts } from '~/components/Facts'
import { GameData } from '~/components/GameData'
import { LayoutSelector } from '~/components/LayoutSelector'
import { Guard } from '~/components/Guard'
import { Reference } from '~/components/Reference'
import { SaveEditor } from '~/components/SaveEditor'
import { SaveSource } from '~/components/SaveSource'
import { ShareSave } from '~/components/ShareSave'
import { Snapshots } from '~/components/Snapshots'
import { TestRecord } from '~/components/TestRecord'

export const Route = createFileRoute('/')({ component: Home })

function Kpis() {
  const w = useWorkspace()
  const [log] = useExperimentLog()
  const [custom] = useCustomExperiments()
  const ids = [...EXPERIMENTS.map((x) => x.id), ...custom.map((c) => c.id)]
  const worked = ids.filter((id) => statusOf(id, log[id]) === 'worked').length
  const tested = ids.filter((id) => statusOf(id, log[id]) !== 'untested').length
  return (
    <div className="kpis" aria-live="polite">
      <div className="kpi">
        <b>{w.profile ? bytes(w.profile.bytes.length) : 'Not loaded'}</b>
        <span>{w.profile ? `SaveProfile.sav, ${w.profile.roundTrip ? 'rewrites byte for byte' : 'does not rewrite exactly'}` : 'your save'}</span>
      </div>
      <div className="kpi">
        <b>{w.baseline ? when(w.baseline.at) : 'Not set'}</b>
        <span>baseline</span>
      </div>
      <div className="kpi">
        <b>
          {worked}/{ids.length}
        </b>
        <span>confirmed in game ({tested} tested)</span>
      </div>
      <div className="kpi">
        <b>{w.snapshots.length}</b>
        <span>versions in history</span>
      </div>
    </div>
  )
}

function Home() {
  return (
    <WorkspaceProvider>
      <header className="band hero">
        <div className="wrap">
          <div className="top">
            <div>
              <p className="crumb">Returnal · PC saves · UE 4.25</p>
              <h1>Returnal save editor</h1>
              <p className="lede">
                Upload your save, edit it, download the result. Everything runs in this browser, and each change can be proven in game one at
                a time. The PC build is the proving ground for a full-unlock save with the pre-order suit on PS5.
              </p>
              <p className="viewers">
                <a className="btn" href={`${import.meta.env.BASE_URL}layouts/index.html`}>
                  Layout viewer
                </a>
                <a className="btn" href={`${import.meta.env.BASE_URL}layouts/tower.html`}>
                  Tower layouts
                </a>
              </p>
            </div>
            <Kpis />
          </div>
        </div>
      </header>

      <nav className="secnav scroll" aria-label="Sections">
        <a href="#save">Your save</a>
        <a href="#share">Share</a>
        <a href="#edit">Browse and edit</a>
        <a href="#layout">Layout</a>
        <a href="#experiments">Experiments</a>
        <a href="#record">Record</a>
        <a href="#history">History</a>
        <a href="#reference">Reference save</a>
        <a href="#game">Game data</a>
        <a href="#facts">Facts</a>
      </nav>

      <main>
        <Guard name="Your save">
          <SaveSource />
        </Guard>
        <Guard name="Share">
          <ShareSave />
        </Guard>
        <Guard name="Browse and edit">
          <SaveEditor />
        </Guard>
        <Guard name="Layout">
          <LayoutSelector />
        </Guard>
        <Guard name="Experiments">
          <Experiments />
        </Guard>
        <Guard name="Record">
          <TestRecord />
        </Guard>
        <Guard name="History">
          <Snapshots />
          <div className="wrap">
            <Backup />
          </div>
        </Guard>
        <Guard name="Reference save">
          <Reference />
        </Guard>
        <Guard name="Game data">
          <GameData />
        </Guard>
        <Facts />
      </main>

      <footer className="band foot">
        <div className="wrap">
          <p>Saves, snapshots and results stay in this browser: no save data is ever uploaded.</p>
        </div>
      </footer>
    </WorkspaceProvider>
  )
}
