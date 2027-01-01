import React, { useState, useEffect, useRef } from "react";
import { Toaster, toast } from "sonner";
import { SE33FrameData, PayloadType, HeartRateEntry, HeartRateUnit } from "./types/se33";
import {
  createSampleFrames,
  encodeSE33Frame,
  decodeSE33Frame,
} from "./utils/se33Protocol";
import { generateMasterExportMarkdown } from "./utils/exportHelper";
import { KhandhaLoopMonitor } from "./components/KhandhaLoopMonitor";
import {
  KhandhaLoopState,
  KhandhaTelemetryInput,
  advanceKhandhaStage,
  loadPersistedKhandhaBundle,
  savePersistedKhandhaBundle,
} from "./utils/khandhaLoop";
import {
  InstitutionalPartnerNode,
  buildPartnerSe33Frame,
  loadPartnerRegistry,
  savePartnerRegistry,
} from "./utils/partnerRegistry";
import {
  PersistedAllocationBundle,
  ResourceAllocationPlan,
  buildAllocationSe33Frame,
  loadAllocationBundle,
  saveAllocationBundle,
} from "./utils/resourceAllocator";
import {
  PersistedMidTierBundle,
  MidTierOperatorRecord,
  buildMidTierOperatorSe33Frame,
  loadMidTierBundle,
  saveMidTierBundle,
} from "./utils/midTierOperators";
import {
  TradeTransactionRecord,
  buildTradeSe33Frame,
  loadTradeLedger,
  saveTradeLedger,
} from "./utils/tradeBridge";
import {
  TimeCellBundle,
  buildTimeCellSe33Frame,
  loadTimeCellBundle,
  saveTimeCellBundle,
} from "./utils/timeCellSynthesis";
import {
  ArayaAnalysisResult,
  ArayaExportSummary,
  buildArayaSe33Frame,
  readPersistedArayaExportSummary,
} from "./utils/arayaTimeCell";
import {
  buildTgpscSe33Frame,
  readPersistedTgpscExportSummary,
  TgpscEchoLedgerEvent,
  TgpscExportSummary,
} from "./utils/tgpscCellTimeEcho";
import {
  buildG01Se33Frame,
  G01AuditLedgerEntry,
  G01ExportSummary,
  G01SimulationResult,
  readPersistedG01ExportSummary,
} from "./utils/g01NextCircadian";
import {
  buildSpectroCropSe33Frame,
  readPersistedSpectroCropExportSummary,
  SpectroCropExportSummary,
  SpectroCropSimResult,
  SpectroCropVaultEntry,
} from "./utils/spectroCropSync";
import {
  buildVesicleSe33Frame,
  readPersistedVesicleExportSummary,
  VesicleExportSummary,
  VesicleKaiAbcSimResult,
  VesicleLedgerEntry,
} from "./utils/vesicleCellTimeEcho";
import {
  buildMitoMdpSe33Frame,
  MitoMdpExportSummary,
  MitoMdpLedgerEntry,
  readPersistedMitoMdpExportSummary,
} from "./utils/mitoMdpVesicleEcho";
import {
  buildCrossSystemSe33Frame,
  CrossSystemChainState,
  CrossSystemExportSummary,
  readPersistedCrossSystemExportSummary,
} from "./utils/crossSystemBreeding";
import {
  buildSymphonySe33Frame,
  readPersistedSymphonyExportSummary,
  SymphonyExportSummary,
  SymphonyState,
} from "./utils/accountWideSymphonyEcho";
import {
  buildMamDeSe33Frame,
  MamDeExportSummary,
  MamDeLedgerEntry,
  readPersistedMamDeExportSummary,
} from "./utils/mamDeCore";
import {
  AtpReserveExportSummary,
  AtpReserveLedgerEntry,
  buildAtpReserveSe33Frame,
  readPersistedAtpReserveExportSummary,
} from "./utils/atpReserveCentralRule";
import {
  buildMasterTimeCellSe33Frame,
  MasterTimeCellExportSummary,
  MasterTimeCellLedgerEntry,
  readPersistedMasterTimeCellExportSummary,
} from "./utils/masterTimeCellPulsar";
import {
  buildPersonalHistorySe33Frame,
  PersonalHistoryExportSummary,
  PersonalHistoryLedgerEntry,
  readPersistedPersonalHistoryExportSummary,
} from "./utils/personalHistoryShiva";
import {
  buildEmailManifestSe33Frame,
  EmailManifestExportSummary,
  EmailManifestLedgerEntry,
  readPersistedEmailManifestExportSummary,
} from "./utils/emailAttachmentManifest";
import {
  buildNexusSe33Frame,
  readPersistedNexusExportSummary,
  UmbilicalNexusExportSummary,
  UmbilicalNexusLedgerEntry,
} from "./utils/umbilicalNexusControlPlane";
import {
  buildPlacentaSe33Frame,
  PlacentaKnowledgeExportSummary,
  PlacentaLedgerEntry,
  readPersistedPlacentaExportSummary,
} from "./utils/globalPlacentaKnowledgeEngine";
import {
  buildImmunohematologySe33Frame,
  ImmunohematologyExportSummary,
  ImmunohematologyLedgerEntry,
  readPersistedImmunoExportSummary,
} from "./utils/immunohematologyReferenceEngine";
import {
  BloodCirculationExportSummary,
  BloodCirculationLedgerEntry,
  buildBloodCirculationSe33Frame,
  readPersistedBloodCirculationExportSummary,
} from "./utils/bloodCirculationReferenceEngine";
import {
  buildUmbilicalCommandSe33Frame,
  readPersistedUmbilicalCommandExportSummary,
  UmbilicalCommandExportSummary,
  UmbilicalCommandLedgerEntry,
} from "./utils/umbilicalCordCommandSet";
import {
  buildModule42Se33Frame,
  Module42ExportSummary,
  Module42LedgerEntry,
  readPersistedModule42ExportSummary,
} from "./utils/module42MedicalLabEngine";
import {
  buildMusicSe33Frame,
  MusicExportSummary,
  readPersistedMusicExportSummary,
} from "./utils/multiTrackMusicEngine";
import {
  buildUnifiedNoteSe33Frame,
  readPersistedUnifiedNoteExportSummary,
  UnifiedMasterNoteSummary,
  UnifiedNoteEntry,
} from "./utils/unifiedMasterNoteRegistry";
import {
  buildWeiboSnapshotSe33Frame,
  readPersistedWeiboExportSummary,
  WeiboSnapshotExportSummary,
  WeiboSnapshotLedgerEntry,
} from "./utils/weiboEntropySnapshot";
import {
  buildRun081Se33Frame,
  readPersistedRun081ExportSummary,
  Run081ExportSummary,
  Run081LedgerEntry,
} from "./utils/run081PortableCell";
import {
  buildHagfishScbSe33Frame,
  HagfishScbExportSummary,
  HagfishScbLedgerEntry,
  readPersistedHagfishScbExportSummary,
} from "./utils/hagfishScbHunt";
import {
  buildNebulaCapsuleSe33Frame,
  NebulaCapsuleLedgerEntry,
  NebulaMasterExportSummary,
  readPersistedNebulaExportSummary,
} from "./utils/nebulaMasterCapsule";
import {
  buildRun097ASe33Frame,
  readPersistedRun097AExportSummary,
  Run097AExportSummary,
  Run097ALedgerEntry,
} from "./utils/run097MemoryReconciliation";
import {
  buildSyntheticLineageSe33Frame,
  readPersistedSyntheticLineageExportSummary,
  SyntheticCancerSystemState,
  SyntheticLineageExportSummary,
  SyntheticLineageLedgerEntry,
} from "./utils/syntheticLineageSim";
import {
  buildTokenSupplyXrSe33Frame,
  readPersistedXrExportSummary,
  TokenSupplyXrExportSummary,
  TokenSupplyXRSnapshot,
} from "./utils/tokenSupplyXr";
import {
  buildCellularEnergySe33Frame,
  CellularEnergyEvaluation,
  CellularEnergyExportSummary,
  CellularEnergyLedgerEntry,
  readPersistedCellularEnergyExportSummary,
} from "./utils/cellularEnergyStress";
import {
  buildEntityGraphSe33Frame,
  EntityGraphExportSummary,
  EntityGraphLedgerEntry,
  readPersistedEntityGraphExportSummary,
} from "./utils/entityRelationshipGraph";
import {
  BiophiliaExportSummary,
  BiophiliaLedgerEntry,
  buildBiophiliaSe33Frame,
  NlsEntropyAnalysis,
  readPersistedBiophiliaExportSummary,
} from "./utils/biophiliaNlsProcessor";
import {
  buildCircuitSe33Frame,
  CircuitLedgerEntry,
  FullCircuitSimulationResult,
  IshaCircuitExportSummary,
  readPersistedCircuitExportSummary,
} from "./utils/ishaSystemCircuit";
import {
  buildStellaAsmSe33Frame,
  readPersistedStellaAsmExportSummary,
  StellaAsmExportSummary,
  StellaAsmLedgerEntry,
} from "./utils/stellaAarch64Engine";
import {
  buildCircuitBusSe33Frame,
  CircuitBusExportSummary,
  CircuitBusLedgerEntry,
  readPersistedCircuitBusExportSummary,
  UnifiedSystemCircuitState,
} from "./utils/systemCircuitBus";
import {
  buildEvolutionSe33Frame,
  EvolutionExportSummary,
  EvolutionLedgerEntry,
  EvolutionParams,
  readPersistedEvolutionExportSummary,
} from "./utils/selfImprovementLoop";
import {
  buildDiscoverySe33Frame,
  readPersistedDiscoveryExportSummary,
  StellaDiscoveryExportSummary,
  StellaDiscoveryLedgerEntry,
} from "./utils/stellaSelfDiscovery";
import {
  buildExternalCircuitSe33Frame,
  ExternalCircuitExportSummary,
  ExternalCircuitLedgerEntry,
  readPersistedExternalCircuitExportSummary,
} from "./utils/externalSystemCircuit";
import {
  readPersistedSignalTxExportSummary,
  SignalExportPacket,
  SignalTxExportSummary,
  SignalTxLedgerEntry,
} from "./utils/signalExportTransmitter";
import {
  InboundBridgeExportSummary,
  InboundBridgeLedgerEntry,
  InboundCircuitSample,
  readPersistedInboundBridgeExportSummary,
} from "./utils/inboundExternalBridge";
import {
  AllPortExportSummary,
  readPersistedAllPortExportSummary,
} from "./utils/unifiedAllPortCircuit";
import {
  NebulaCoreExportSummary,
  NebulaCoreLedgerEntry,
  NebulaVmState,
  readPersistedNebulaCoreExportSummary,
} from "./utils/nebulaUnifiedCore";
import {
  NebulaFlowExportSummary,
  NebulaFlowLedgerEntry,
  NebulaFlowState,
  readPersistedNebulaFlowExportSummary,
} from "./utils/nebulaApprovalFlow";
import {
  appendLiveGeolocationEntry,
  BrowserPermissionState,
  buildLiveLocationSe33Frame,
  classifyGeolocationErrorCode,
  createGeoFixRecord,
  createInitialLiveGeolocationLedger,
  fetchLocalWeatherAtCoordinates,
  GeoFixRecord,
  GeolocationAccessStatus,
  isGeolocationSupported,
  LiveGeolocationExportSummary,
  LiveGeolocationLedgerEntry,
  loadPersistedLiveGeolocationBundle,
  LocalWeatherSnapshot,
  queryBrowserGeolocationPermission,
  requestBrowserPositionOnce,
  savePersistedLiveGeolocationBundle,
  summarizeLiveGeolocationForExport,
} from "./utils/liveGeolocation";
import {
  appendBgRuntimeEntry,
  BG_RUNTIME_CHANNEL_NAME,
  BG_SW_SCRIPT_URL,
  BG_WORKER_SCRIPT_URL,
  BgJobKind,
  BgQueuedJob,
  BgRuntimeExportSummary,
  BgRuntimeLedgerEntry,
  BgRuntimeSnapshot,
  buildBgRuntimeSe33Frame,
  createBgJob,
  createInitialBgSnapshot,
  executeBgJobSynchronously,
  loadPersistedBgRuntimeBundle,
  probeBgCapabilities,
  savePersistedBgRuntimeBundle,
  summarizeBgRuntimeForExport,
} from "./utils/backgroundRuntimeCircuit";
import {
  appendCompassLedgerEntry,
  buildLiveCompassSe33Frame,
  circularSmoothHeading,
  CompassLedgerEntry,
  CompassReading,
  CompassStatus,
  createCompassReading,
  createInitialCompassLedger,
  isDeviceOrientationSupported,
  LiveCompassExportSummary,
  loadPersistedLiveCompassBundle,
  OrientationLikeEvent,
  parseOrientationEvent,
  requestIosOrientationPermission,
  requiresIosOrientationPermission,
  savePersistedLiveCompassBundle,
  summarizeLiveCompassForExport,
} from "./utils/liveCompassCircuit";
import {
  NebulaLabExportSummary,
  NebulaLabLedgerEntry,
  NebulaLabState,
  readPersistedNebulaLabExportSummary,
} from "./utils/nebulaSafeLab";
import {
  FactoryLedgerEntry,
  FactoryStoreState,
  NebulaFactoryExportSummary,
  readPersistedNebulaFactoryExportSummary,
} from "./utils/nebulaArtifactFactory";
import {
  BioenergeticsExportSummary,
  BioenergeticsLedgerEntry,
  BioenergeticsRunResult,
  readPersistedBioenergeticsExportSummary,
} from "./utils/bioenergeticsLayers";
import {
  CircuitEvolveResult,
  IntegratedCircuitExportSummary,
  IntegratedCircuitLedgerEntry,
  readPersistedIcbExportSummary,
} from "./utils/integratedBioCircuit";
import {
  HazardAssessment,
  HazardExportSummary,
  HazardLedgerEntry,
  readPersistedHazardExportSummary,
} from "./utils/hazardSentinel";
import { PartnerRegistryView } from "./components/PartnerRegistryView";
import { ResourceAllocationPanel } from "./components/ResourceAllocationPanel";
import { MidTierSelectionPanel } from "./components/MidTierSelectionPanel";
import { TradeBridgePanel } from "./components/TradeBridgePanel";
import { TimeCellSynthesisView } from "./components/TimeCellSynthesisView";
import { ArayaTimeCellView } from "./components/ArayaTimeCellView";
import { TgpscCellTimeEchoView } from "./components/TgpscCellTimeEchoView";
import { G01NextCircadianView } from "./components/G01NextCircadianView";
import { SpectroCropSyncView } from "./components/SpectroCropSyncView";
import { VesicleCellTimeEchoView } from "./components/VesicleCellTimeEchoView";
import { MitoMdpVesicleEchoView } from "./components/MitoMdpVesicleEchoView";
import { CrossSystemBreedingView } from "./components/CrossSystemBreedingView";
import { AccountWideSymphonyEchoView } from "./components/AccountWideSymphonyEchoView";
import { MamDeCoreView } from "./components/MamDeCoreView";
import { AtpReserveCentralView } from "./components/AtpReserveCentralView";
import { MasterTimeCellPulsarView } from "./components/MasterTimeCellPulsarView";
import { PersonalHistoryShivaView } from "./components/PersonalHistoryShivaView";
import { EmailAttachmentManifestView } from "./components/EmailAttachmentManifestView";
import { UmbilicalNexusView } from "./components/UmbilicalNexusView";
import { GlobalPlacentaKnowledgeView } from "./components/GlobalPlacentaKnowledgeView";
import { ImmunohematologyView } from "./components/ImmunohematologyView";
import { BloodCirculationView } from "./components/BloodCirculationView";
import { UmbilicalCordCommandSetView } from "./components/UmbilicalCordCommandSetView";
import { UnifiedMasterNoteView } from "./components/UnifiedMasterNoteView";
import { WeiboEntropySnapshotView } from "./components/WeiboEntropySnapshotView";
import { Run081PortableCellView } from "./components/Run081PortableCellView";
import { HagfishScbHuntView } from "./components/HagfishScbHuntView";
import { NebulaMasterCapsuleView } from "./components/NebulaMasterCapsuleView";
import { Run097MemoryReconciliationView } from "./components/Run097MemoryReconciliationView";
import { SyntheticLineageSimView } from "./components/SyntheticLineageSimView";
import { TokenSupplyXrView } from "./components/TokenSupplyXrView";
import { CellularEnergyStressView } from "./components/CellularEnergyStressView";
import { EntityRelationshipGraphView } from "./components/EntityRelationshipGraphView";
import { BiophiliaNlsView } from "./components/BiophiliaNlsView";
import { IshaSystemCircuitView } from "./components/IshaSystemCircuitView";
import { StellaAarch64View } from "./components/StellaAarch64View";
import { SystemCircuitBusView } from "./components/SystemCircuitBusView";
import { SelfImprovementLoopView } from "./components/SelfImprovementLoopView";
import { StellaSelfDiscoveryView } from "./components/StellaSelfDiscoveryView";
import { ExternalSystemCircuitView } from "./components/ExternalSystemCircuitView";
import { SignalExportTransmitterView } from "./components/SignalExportTransmitterView";
import { InboundExternalBridgeView } from "./components/InboundExternalBridgeView";
import { UnifiedAllPortCircuitView } from "./components/UnifiedAllPortCircuitView";
import { NebulaUnifiedCoreView } from "./components/NebulaUnifiedCoreView";
import { NebulaApprovalFlowView } from "./components/NebulaApprovalFlowView";
import { LiveGeolocationView } from "./components/LiveGeolocationView";
import { BackgroundRuntimeCircuitView } from "./components/BackgroundRuntimeCircuitView";
import { LiveCompassCircuitView } from "./components/LiveCompassCircuitView";
import { NebulaSafeLabView } from "./components/NebulaSafeLabView";
import { NebulaArtifactFactoryView } from "./components/NebulaArtifactFactoryView";
import { BioenergeticsLayersView } from "./components/BioenergeticsLayersView";
import { IntegratedBioCircuitView } from "./components/IntegratedBioCircuitView";
import { HazardSentinelView } from "./components/HazardSentinelView";
import { HeaderInspector } from "./components/HeaderInspector";
import { FrameLogTable } from "./components/FrameLogTable";
import { FrameGenerator } from "./components/FrameGenerator";
import { CodeGenerator } from "./components/CodeGenerator";
import { EkadonisBookViewer } from "./components/EkadonisBookViewer";
import { WaveResonanceStudio } from "./components/WaveResonanceStudio";
import { BioTelemetryCharts } from "./components/BioTelemetryCharts";
import { HeartRateTrends } from "./components/HeartRateTrends";
import { HeartRatePrediction } from "./components/HeartRatePrediction";
import { HeartRateHeatmap } from "./components/HeartRateHeatmap";
import { AiAnalyzerModal } from "./components/AiAnalyzerModal";
import { ClinicManagementView } from "./components/ClinicManagementView";
import { PlasmaArcSimulationView } from "./components/PlasmaArcSimulationView";
import { PopulationGeneticsLab } from "./components/PopulationGeneticsLab";
import { QualityCapaManager } from "./components/QualityCapaManager";
import {
  Building2,
  Flame,
  Cpu,
  Activity,
  Layers,
  Code2,
  BookOpen,
  Zap,
  ShieldCheck,
  Heart,
  Sparkles,
  Terminal,
  Server,
  Download,
  Wifi,
  Radio,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Dna,
  ClipboardCheck,
  Brain,
  Globe2,
  Sliders,
  Languages,
  ArrowLeftRight,
  Clock,
  Sun,
  Leaf,
  FlaskConical,
  Network,
  BatteryCharging,
  Mail,
  Droplets,
  HeartPulse,
  BarChart3,
  GitPullRequest,
  GitBranch,
  Compass,
  MapPin,
} from "lucide-react";

export default function App() {
  const [frames, setFrames] = useState<SE33FrameData[]>(() => createSampleFrames());
  const [selectedFrame, setSelectedFrame] = useState<SE33FrameData | null>(null);
  const [isStreaming, setIsStreaming] = useState<boolean>(true);
  const [streamRateHz, setStreamRateHz] = useState<number>(2); // Default 2Hz
  const [activeMainTab, setActiveMainTab] = useState<
    "inspector" | "generator" | "code" | "book" | "bio" | "genetics" | "quality" | "wave" | "clinic" | "plasma" | "partners" | "resources" | "mid_tier" | "trade" | "time_cell" | "araya" | "tgpsc" | "g01_next" | "spectrocrop" | "vesicle" | "mito_mdp" | "cross_system" | "symphony" | "mam_de" | "atp_reserve" | "pulsar_cell" | "personal_shiva" | "email_manifest" | "umbilical_nexus" | "placenta_knowledge" | "immunohematology" | "blood_circulation" | "umbilical_command_set" | "unified_master_note" | "weibo_snapshot" | "run081_cell" | "hagfish_scb_hunt" | "nebula_master_capsule" | "run097_memory_reconciliation" | "synthetic_lineage_sim" | "token_supply_xr" | "cellular_energy_stress" | "entity_graph_ewbg" | "biophilia_nls_sim" | "isha_system_circuit" | "stella_aarch64_engine" | "system_circuit_bus" | "self_improvement_loop" | "stella_self_discovery" | "external_system_circuit" | "signal_export_transmitter" | "inbound_external_bridge" | "unified_all_port_circuit" | "nebula_unified_core" | "nebula_approval_flow" | "live_geolocation" | "background_runtime_circuit" | "live_compass_circuit" | "nebula_safe_lab" | "nebula_artifact_factory" | "bioenergetics_layers" | "integrated_bio_circuit" | "hazard_sentinel"
  >("hazard_sentinel");

  // Local Heart Rate history state
  const [heartRateHistory, setHeartRateHistory] = useState<HeartRateEntry[]>([
    { bpm: 72, timestamp: "22:45:00", note: "5-chamber cardiac resonance", bioResonance: 11.675 },
    { bpm: 68, timestamp: "22:50:00", note: "Resting equilibrium", bioResonance: 11.68 },
  ]);

  // Custom BPM Threshold Bounds for Bio-Telemetry Alert System (replaces hardcoded 50-120 range)
  const [bpmThresholdBounds, setBpmThresholdBounds] = useState<{ low: number; high: number }>({
    low: 50,
    high: 120,
  });

  // Heart rate display unit state (BPM, BPS, MS_INTERVAL)
  const [hrUnit, setHrUnit] = useState<HeartRateUnit>("BPM");

  const handleAddHeartRateEntry = (entry: HeartRateEntry) => {
    setHeartRateHistory((prev) => [entry, ...prev]);
    // Alert trigger using custom configured bounds
    if (entry.bpm < bpmThresholdBounds.low) {
      toast.warning(`Bradycardia Alert: ${entry.bpm} BPM`, {
        description: `Heart rate dropped below the configured threshold of ${bpmThresholdBounds.low} BPM.`,
      });
    } else if (entry.bpm > bpmThresholdBounds.high) {
      toast.error(`Tachycardia Alert: ${entry.bpm} BPM`, {
        description: `Heart rate exceeded the configured threshold of ${bpmThresholdBounds.high} BPM.`,
      });
    }
  };

  // AI Modal State
  const [aiModalOpen, setAiModalOpen] = useState<boolean>(false);
  const [aiTargetFrame, setAiTargetFrame] = useState<SE33FrameData | null>(null);

  // Synchronized 5-Stage Khandha Loop State (Header Overlay + Clinic Management, persisted in localStorage)
  const [khandhaTelemetry, setKhandhaTelemetry] = useState<KhandhaTelemetryInput>(
    () => loadPersistedKhandhaBundle().telemetry
  );
  const [khandhaState, setKhandhaState] = useState<KhandhaLoopState>(
    () => loadPersistedKhandhaBundle().state
  );
  const [khandhaOverlayOpen, setKhandhaOverlayOpen] = useState<boolean>(false);

  // Append-only Institutional Partner Registry (pre-anchored with PEANYA + UNESCO China)
  const [partners, setPartners] = useState<InstitutionalPartnerNode[]>(() => loadPartnerRegistry());
  const [allocationBundle, setAllocationBundle] = useState<PersistedAllocationBundle>(() =>
    loadAllocationBundle(partners)
  );
  const [midTierBundle, setMidTierBundle] = useState<PersistedMidTierBundle>(() =>
    loadMidTierBundle()
  );
  const [tradeLedger, setTradeLedger] = useState<TradeTransactionRecord[]>(() =>
    loadTradeLedger()
  );
  const [timeCellBundle, setTimeCellBundle] = useState<TimeCellBundle>(() =>
    loadTimeCellBundle()
  );
  const [arayaSummary, setArayaSummary] = useState<ArayaExportSummary | null>(() =>
    readPersistedArayaExportSummary()
  );
  const [tgpscSummary, setTgpscSummary] = useState<TgpscExportSummary | null>(() =>
    readPersistedTgpscExportSummary()
  );
  const [g01Summary, setG01Summary] = useState<G01ExportSummary | null>(() =>
    readPersistedG01ExportSummary()
  );
  const [spectroCropSummary, setSpectroCropSummary] = useState<SpectroCropExportSummary | null>(() =>
    readPersistedSpectroCropExportSummary()
  );
  const [vesicleSummary, setVesicleSummary] = useState<VesicleExportSummary | null>(() =>
    readPersistedVesicleExportSummary()
  );
  const [mitoMdpSummary, setMitoMdpSummary] = useState<MitoMdpExportSummary | null>(() =>
    readPersistedMitoMdpExportSummary()
  );
  const [crossSystemSummary, setCrossSystemSummary] = useState<CrossSystemExportSummary | null>(() =>
    readPersistedCrossSystemExportSummary()
  );
  const [symphonySummary, setSymphonySummary] = useState<SymphonyExportSummary | null>(() =>
    readPersistedSymphonyExportSummary()
  );
  const [mamDeSummary, setMamDeSummary] = useState<MamDeExportSummary | null>(() =>
    readPersistedMamDeExportSummary()
  );
  const [atpReserveSummary, setAtpReserveSummary] = useState<AtpReserveExportSummary | null>(() =>
    readPersistedAtpReserveExportSummary()
  );
  const [masterTimeCellSummary, setMasterTimeCellSummary] = useState<MasterTimeCellExportSummary | null>(() =>
    readPersistedMasterTimeCellExportSummary()
  );
  const [personalHistorySummary, setPersonalHistorySummary] = useState<PersonalHistoryExportSummary | null>(() =>
    readPersistedPersonalHistoryExportSummary()
  );
  const [emailManifestSummary, setEmailManifestSummary] = useState<EmailManifestExportSummary | null>(() =>
    readPersistedEmailManifestExportSummary()
  );
  const [umbilicalNexusSummary, setUmbilicalNexusSummary] = useState<UmbilicalNexusExportSummary | null>(() =>
    readPersistedNexusExportSummary()
  );
  const [placentaKnowledgeSummary, setPlacentaKnowledgeSummary] = useState<PlacentaKnowledgeExportSummary | null>(() =>
    readPersistedPlacentaExportSummary()
  );
  const [immunoSummary, setImmunoSummary] = useState<ImmunohematologyExportSummary | null>(() =>
    readPersistedImmunoExportSummary()
  );
  const [circulationSummary, setCirculationSummary] = useState<BloodCirculationExportSummary | null>(() =>
    readPersistedBloodCirculationExportSummary()
  );
  const [umbilicalCommandSummary, setUmbilicalCommandSummary] = useState<UmbilicalCommandExportSummary | null>(() =>
    readPersistedUmbilicalCommandExportSummary()
  );
  const [module42Summary, setModule42Summary] = useState<Module42ExportSummary | null>(() =>
    readPersistedModule42ExportSummary()
  );
  const [musicSummary, setMusicSummary] = useState<MusicExportSummary | null>(() =>
    readPersistedMusicExportSummary()
  );
  const [unifiedNoteSummary, setUnifiedNoteSummary] = useState<UnifiedMasterNoteSummary | null>(() =>
    readPersistedUnifiedNoteExportSummary()
  );
  const [weiboSnapshotSummary, setWeiboSnapshotSummary] = useState<WeiboSnapshotExportSummary | null>(() =>
    readPersistedWeiboExportSummary()
  );
  const [run081Summary, setRun081Summary] = useState<Run081ExportSummary | null>(() =>
    readPersistedRun081ExportSummary()
  );
  const [hagfishScbSummary, setHagfishScbSummary] = useState<HagfishScbExportSummary | null>(() =>
    readPersistedHagfishScbExportSummary()
  );
  const [nebulaMasterSummary, setNebulaMasterSummary] = useState<NebulaMasterExportSummary | null>(() =>
    readPersistedNebulaExportSummary()
  );
  const [run097ASummary, setRun097ASummary] = useState<Run097AExportSummary | null>(() =>
    readPersistedRun097AExportSummary()
  );
  const [syntheticLineageSummary, setSyntheticLineageSummary] = useState<SyntheticLineageExportSummary | null>(() =>
    readPersistedSyntheticLineageExportSummary()
  );
  const [tokenSupplyXrSummary, setTokenSupplyXrSummary] = useState<TokenSupplyXrExportSummary | null>(() =>
    readPersistedXrExportSummary()
  );
  const [cellularEnergySummary, setCellularEnergySummary] = useState<CellularEnergyExportSummary | null>(() =>
    readPersistedCellularEnergyExportSummary()
  );
  const [entityGraphSummary, setEntityGraphSummary] = useState<EntityGraphExportSummary | null>(() =>
    readPersistedEntityGraphExportSummary()
  );
  const [biophiliaSummary, setBiophiliaSummary] = useState<BiophiliaExportSummary | null>(() =>
    readPersistedBiophiliaExportSummary()
  );
  const [ishaCircuitSummary, setIshaCircuitSummary] = useState<IshaCircuitExportSummary | null>(() =>
    readPersistedCircuitExportSummary()
  );
  const [stellaAsmSummary, setStellaAsmSummary] = useState<StellaAsmExportSummary | null>(() =>
    readPersistedStellaAsmExportSummary()
  );
  const [circuitBusSummary, setCircuitBusSummary] = useState<CircuitBusExportSummary | null>(() =>
    readPersistedCircuitBusExportSummary()
  );
  const [evolutionSummary, setEvolutionSummary] = useState<EvolutionExportSummary | null>(() =>
    readPersistedEvolutionExportSummary()
  );
  const [discoverySummary, setDiscoverySummary] = useState<StellaDiscoveryExportSummary | null>(() =>
    readPersistedDiscoveryExportSummary()
  );
  const [externalCircuitSummary, setExternalCircuitSummary] = useState<ExternalCircuitExportSummary | null>(() =>
    readPersistedExternalCircuitExportSummary()
  );
  const [signalTxSummary, setSignalTxSummary] = useState<SignalTxExportSummary | null>(() =>
    readPersistedSignalTxExportSummary()
  );
  const [inboundBridgeSummary, setInboundBridgeSummary] = useState<InboundBridgeExportSummary | null>(() =>
    readPersistedInboundBridgeExportSummary()
  );
  const [allPortSummary, setAllPortSummary] = useState<AllPortExportSummary | null>(() =>
    readPersistedAllPortExportSummary()
  );
  const [nebulaCoreSummary, setNebulaCoreSummary] = useState<NebulaCoreExportSummary | null>(() =>
    readPersistedNebulaCoreExportSummary()
  );
  const [nebulaFlowSummary, setNebulaFlowSummary] = useState<NebulaFlowExportSummary | null>(() =>
    readPersistedNebulaFlowExportSummary()
  );
  const [nebulaLabSummary, setNebulaLabSummary] = useState<NebulaLabExportSummary | null>(() =>
    readPersistedNebulaLabExportSummary()
  );
  const [nebulaFactorySummary, setNebulaFactorySummary] =
    useState<NebulaFactoryExportSummary | null>(() =>
      readPersistedNebulaFactoryExportSummary()
    );
  const [bioenergeticsSummary, setBioenergeticsSummary] =
    useState<BioenergeticsExportSummary | null>(() =>
      readPersistedBioenergeticsExportSummary()
    );
  const [icbSummary, setIcbSummary] =
    useState<IntegratedCircuitExportSummary | null>(() =>
      readPersistedIcbExportSummary()
    );
  const [hazardSummary, setHazardSummary] =
    useState<HazardExportSummary | null>(() =>
      readPersistedHazardExportSummary()
    );

  // Google Maps Platform Demo Key quota banner state (Tier 1 & 2)
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState<boolean>(false);

  // Module 54: Live Geolocation Access on App Entry
  const initialGeoBundle = useRef(loadPersistedLiveGeolocationBundle());
  const [geoStatus, setGeoStatus] = useState<GeolocationAccessStatus>("IDLE");
  const [geoPermission, setGeoPermission] = useState<BrowserPermissionState>("unknown");
  const [geoErrorMsg, setGeoErrorMsg] = useState<string | null>(null);
  const [geoFixes, setGeoFixes] = useState<GeoFixRecord[]>(() => initialGeoBundle.current.fixes);
  const [geoWeather, setGeoWeather] = useState<LocalWeatherSnapshot | null>(
    () => initialGeoBundle.current.weather
  );
  const [geoLedger, setGeoLedger] = useState<LiveGeolocationLedgerEntry[]>(
    () => initialGeoBundle.current.ledger
  );
  const [geoWatching, setGeoWatching] = useState<boolean>(false);
  const [geoHighAccuracy, setGeoHighAccuracy] = useState<boolean>(true);
  const [geoWeatherLoading, setGeoWeatherLoading] = useState<boolean>(false);
  const geoWatchIdRef = useRef<number | null>(null);
  const geoSeqRef = useRef<bigint>(94000n);
  const geoInitRequestedRef = useRef<boolean>(false);

  const liveGeoSummary: LiveGeolocationExportSummary = summarizeLiveGeolocationForExport({
    fixes: geoFixes,
    status: geoStatus,
    permissionState: geoPermission,
    weather: geoWeather,
    ledger: geoLedger,
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener("gmp-quota-exceeded", onQuotaExceeded);
    return () => window.removeEventListener("gmp-quota-exceeded", onQuotaExceeded);
  }, []);

  useEffect(() => {
    savePersistedLiveGeolocationBundle({
      fixes: geoFixes,
      weather: geoWeather,
      ledger: geoLedger,
      summary: liveGeoSummary,
    });
  }, [geoFixes, geoWeather, geoLedger, liveGeoSummary]);

  const appendGeoLog = (
    category: LiveGeolocationLedgerEntry["category"],
    targetRef: string,
    dedupKey: string,
    summary: string
  ) => {
    setGeoLedger((prev) => {
      const res = appendLiveGeolocationEntry(prev, {
        category,
        targetRef,
        dedupKey,
        summary,
      });
      return res.appended ? res.ledger : prev;
    });
  };

  const recordGeoPosition = (
    position: GeolocationPosition,
    source: "getCurrentPosition" | "watchPosition"
  ) => {
    setGeoFixes((prev) => {
      const fix = createGeoFixRecord(
        position.coords,
        source,
        position.timestamp,
        prev[0] ?? null
      );
      appendGeoLog(
        "GEO_FIX",
        fix.fixId,
        `LIVE_GEO:FIX:${fix.sha256}`,
        `Acquired ${source} fix ${fix.lat.toFixed(6)}, ${fix.lng.toFixed(6)} (±${Math.round(fix.accuracyMeters)}m)`
      );
      return [fix, ...prev].slice(0, 60);
    });
    setGeoErrorMsg(null);
    setGeoPermission("granted");
    setGeoStatus(source === "watchPosition" ? "WATCHING" : "GRANTED");
  };

  const handleRequestCurrentLocation = async (silentOnError = false) => {
    if (!isGeolocationSupported()) {
      setGeoStatus("UNSUPPORTED");
      setGeoErrorMsg(
        "เบราว์เซอร์หรือสภาพแวดล้อมนี้ไม่รองรับ Geolocation API (อาจเป็น SSR หรือไม่ใช่ HTTPS)"
      );
      return;
    }
    setGeoStatus("REQUESTING");
    setGeoErrorMsg(null);
    const perm = await queryBrowserGeolocationPermission();
    setGeoPermission(perm);

    const res = await requestBrowserPositionOnce({
      enableHighAccuracy: geoHighAccuracy,
      timeoutMs: 12000,
      maximumAgeMs: 0,
    });
    if (res.ok) {
      recordGeoPosition(res.position, "getCurrentPosition");
      if (!silentOnError) {
        toast.success("เข้าถึงตำแหน่งปัจจุบันสำเร็จ", {
          description: `${res.position.coords.latitude.toFixed(6)}, ${res.position.coords.longitude.toFixed(6)} (±${Math.round(res.position.coords.accuracy)} ม.)`,
        });
      }
    } else {
      setGeoStatus(res.status);
      setGeoErrorMsg(res.messageTh);
      if (res.status === "PERMISSION_DENIED") {
        setGeoPermission("denied");
      }
      appendGeoLog(
        "GEO_STATUS",
        res.status,
        `LIVE_GEO:STATUS:${res.status}:${new Date().toISOString().slice(0, 16)}`,
        res.messageTh
      );
      if (!silentOnError) {
        toast.error("ไม่สามารถเข้าถึงตำแหน่งปัจจุบันได้", {
          description: res.messageTh,
        });
      }
    }
  };

  const stopGeoWatch = () => {
    if (geoWatchIdRef.current !== null && typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.clearWatch(geoWatchIdRef.current);
      geoWatchIdRef.current = null;
    }
    setGeoWatching(false);
    setGeoStatus((prev) => (prev === "WATCHING" ? (geoFixes.length > 0 ? "GRANTED" : "IDLE") : prev));
  };

  const handleToggleGeoWatch = () => {
    if (geoWatching) {
      stopGeoWatch();
      toast.info("หยุดติดตามตำแหน่งแบบต่อเนื่องแล้ว");
      return;
    }
    if (!isGeolocationSupported()) {
      setGeoStatus("UNSUPPORTED");
      setGeoErrorMsg("เบราว์เซอร์นี้ไม่รองรับ Geolocation watchPosition");
      return;
    }
    setGeoWatching(true);
    setGeoStatus("REQUESTING");
    setGeoErrorMsg(null);
    geoWatchIdRef.current = navigator.geolocation.watchPosition(
      (position) => recordGeoPosition(position, "watchPosition"),
      (err) => {
        const classified = classifyGeolocationErrorCode(err?.code, err?.message);
        setGeoStatus(classified.status);
        setGeoErrorMsg(classified.messageTh);
        if (classified.status === "PERMISSION_DENIED") {
          setGeoPermission("denied");
          stopGeoWatch();
        }
      },
      { enableHighAccuracy: geoHighAccuracy, maximumAge: 5000, timeout: 15000 }
    );
    toast.success("เริ่มติดตามตำแหน่งแบบต่อเนื่องแล้ว");
  };

  // Automatically request current location when entering the application
  useEffect(() => {
    if (typeof window === "undefined" || geoInitRequestedRef.current) return;
    geoInitRequestedRef.current = true;
    void handleRequestCurrentLocation(true);
    return () => {
      if (geoWatchIdRef.current !== null && typeof navigator !== "undefined" && navigator.geolocation) {
        navigator.geolocation.clearWatch(geoWatchIdRef.current);
        geoWatchIdRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFetchLocalWeather = async () => {
    const latest = geoFixes[0];
    if (!latest) {
      toast.error("กรุณารับพิกัดจริงก่อนดึงสภาพอากาศ");
      return;
    }
    setGeoWeatherLoading(true);
    const res = await fetchLocalWeatherAtCoordinates(latest.lat, latest.lng);
    setGeoWeatherLoading(false);
    if (res.ok) {
      setGeoWeather(res.weather);
      appendGeoLog(
        "GEO_WEATHER",
        latest.fixId,
        `LIVE_GEO:WEATHER:${latest.fixId}:${res.weather.fetchedAtIso.slice(0, 16)}`,
        `Open-Meteo @ ${res.weather.lat},${res.weather.lng}: ${res.weather.temperatureC ?? "-"}°C, RH ${res.weather.humidityPct ?? "-"}%`
      );
      toast.success("ดึงสภาพอากาศ ณ พิกัดจริงสำเร็จ", {
        description: `${res.weather.temperatureC ?? "-"} °C • RH ${res.weather.humidityPct ?? "-"}%`,
      });
    } else {
      toast.error("ดึงสภาพอากาศไม่สำเร็จ", { description: res.error });
    }
  };

  const handleEmitGeoFrame = () => {
    geoSeqRef.current += 1n;
    const latest = geoFixes[0] ?? null;
    const { frame } = buildLiveLocationSe33Frame(latest, geoStatus, geoSeqRef.current);
    setFrames((prev) => [frame, ...prev.slice(0, 99)]);
    setSelectedFrame(frame);
    toast.success("Emitted S.E.33 Frame for Live Geolocation", {
      description: latest
        ? `${latest.lat.toFixed(5)}, ${latest.lng.toFixed(5)} (±${Math.round(latest.accuracyMeters)}m)`
        : `Status=${geoStatus} (no real fix yet)`,
    });
  };

  const handleTriggerGeoKhandha = () => {
    const latest = geoFixes[0] ?? null;
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: latest
        ? `LIVE_GEO:${latest.fixId}:${latest.lat.toFixed(4)},${latest.lng.toFixed(4)}`
        : `LIVE_GEO:STATUS=${geoStatus}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for Live Geolocation", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleClearGeoHistory = () => {
    stopGeoWatch();
    setGeoFixes([]);
    setGeoWeather(null);
    const resetLedger = appendLiveGeolocationEntry(
      createInitialLiveGeolocationLedger(),
      {
        category: "GEO_CLEAR",
        targetRef: "USER_REVOCATION",
        dedupKey: `LIVE_GEO:CLEAR:${new Date().toISOString()}`,
        summary: "User cleared local location history",
      }
    ).ledger;
    setGeoLedger(resetLedger);
    setGeoStatus("IDLE");
    setGeoErrorMsg(null);
    toast.success("ลบประวัติพิกัดในอุปกรณ์เรียบร้อยแล้ว");
  };

  // Module 55: Connected Background Runtime Circuit (Worker + SW + Bus + Lifecycle + WakeLock)
  const initialBgBundle = useRef(loadPersistedBgRuntimeBundle());
  const bgTabIdRef = useRef<string>(`TAB-${Math.random().toString(36).slice(2, 8).toUpperCase()}`);
  const bgPeersRef = useRef<Set<string>>(new Set());
  const bgWorkerRef = useRef<Worker | null>(null);
  const bgFallbackTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const bgSwRegRef = useRef<ServiceWorkerRegistration | null>(null);
  const bgChannelRef = useRef<BroadcastChannel | null>(null);
  const bgWakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);
  const bgWakeLockWantedRef = useRef<boolean>(false);
  const bgSeqRef = useRef<bigint>(95000n);
  const bgInitRef = useRef<boolean>(false);

  const [bgCapabilities, setBgCapabilities] = useState(() => probeBgCapabilities());
  const [bgJobs, setBgJobs] = useState<BgQueuedJob[]>(() => initialBgBundle.current.jobs);
  const [bgLedger, setBgLedger] = useState<BgRuntimeLedgerEntry[]>(
    () => initialBgBundle.current.ledger
  );
  const [bgSnap, setBgSnap] = useState<BgRuntimeSnapshot>(() => ({
    ...createInitialBgSnapshot(),
    jobsQueued: initialBgBundle.current.jobs.filter((j) => j.state === "QUEUED").length,
    jobsCompleted: initialBgBundle.current.jobs.filter((j) => j.state === "COMPLETED").length,
  }));

  const bgSummary: BgRuntimeExportSummary = summarizeBgRuntimeForExport(bgSnap, bgLedger);

  useEffect(() => {
    savePersistedBgRuntimeBundle({ jobs: bgJobs, ledger: bgLedger, summary: bgSummary });
  }, [bgJobs, bgLedger, bgSummary]);

  const appendBgLog = (
    category: BgRuntimeLedgerEntry["category"],
    targetRef: string,
    dedupKey: string,
    summary: string
  ) => {
    setBgLedger((prev) => {
      const res = appendBgRuntimeEntry(prev, { category, targetRef, dedupKey, summary });
      return res.appended ? res.ledger : prev;
    });
  };

  const clearFallbackTimer = () => {
    if (bgFallbackTimerRef.current !== null) {
      clearInterval(bgFallbackTimerRef.current);
      bgFallbackTimerRef.current = null;
    }
  };

  const startFallbackTimerLoop = (intervalMs: number) => {
    clearFallbackTimer();
    setBgSnap((prev) => ({
      ...prev,
      workerStatus: "FALLBACK_TIMER",
      workerIntervalMs: intervalMs,
    }));
    bgFallbackTimerRef.current = setInterval(() => {
      setBgSnap((prev) => ({
        ...prev,
        workerTicks: prev.workerTicks + 1,
        workerLastHeartbeatIso: new Date().toISOString(),
        workerLastDigest: `FB-${Date.now().toString(16).slice(-8)}`,
      }));
    }, intervalMs);
  };

  const dispatchJobToWorker = (job: BgQueuedJob) => {
    if (bgWorkerRef.current) {
      bgWorkerRef.current.postMessage({ type: "RUN_JOB", job });
      return;
    }
    const done = executeBgJobSynchronously(job);
    setBgJobs((prev) => {
      const next = prev.map((j) => (j.id === done.id ? done : j));
      setBgSnap((s) => ({
        ...s,
        jobsQueued: next.filter((j) => j.state === "QUEUED").length,
        jobsCompleted: next.filter((j) => j.state === "COMPLETED").length,
      }));
      return next;
    });
    appendBgLog("BG_JOB", done.id, `BG_RUNTIME:JOB:${done.id}`, `${done.kind} done (${done.checksumFnv64?.slice(0, 10)})`);
  };

  const handleFlushBgQueue = () => {
    setBgJobs((prev) => {
      const queued = prev.filter((j) => j.state === "QUEUED");
      if (queued.length === 0) return prev;
      queued.forEach((j) => dispatchJobToWorker(j));
      setBgSnap((s) => ({ ...s, lastFlushAtIso: new Date().toISOString() }));
      appendBgLog(
        "BG_SYNC",
        "QUEUE_FLUSH",
        `BG_RUNTIME:FLUSH:${Date.now()}`,
        `Dispatched ${queued.length} queued background job(s)`
      );
      return prev.map((j) => (j.state === "QUEUED" ? { ...j, state: "RUNNING" } : j));
    });
    if (bgSwRegRef.current?.active) {
      bgSwRegRef.current.active.postMessage({ type: "QUEUE_FLUSH" });
    }
  };

  const handleEnqueueBgJob = (kind: BgJobKind, label: string, payload: string) => {
    const isOnline = typeof navigator !== "undefined" ? navigator.onLine : true;
    const job = createBgJob({ kind, label, payload, queuedWhileOffline: !isOnline });
    setBgJobs((prev) => {
      const next = [job, ...prev].slice(0, 60);
      setBgSnap((s) => ({
        ...s,
        jobsQueued: next.filter((j) => j.state === "QUEUED").length,
        jobsCompleted: next.filter((j) => j.state === "COMPLETED").length,
      }));
      return next;
    });
    if (isOnline && bgWorkerRef.current) {
      bgWorkerRef.current.postMessage({ type: "RUN_JOB", job });
    } else if (isOnline) {
      dispatchJobToWorker(job);
    } else {
      appendBgLog("BG_JOB", job.id, `BG_RUNTIME:Q:${job.id}`, `Queued offline: ${job.kind}`);
      toast.info("ออฟไลน์อยู่ — บันทึกงานเข้าคิวรอส่งอัตโนมัติเมื่อต่อเน็ตแล้ว");
    }
  };

  const handleClearCompletedBgJobs = () => {
    setBgJobs((prev) => {
      const next = prev.filter((j) => j.state !== "COMPLETED");
      setBgSnap((s) => ({
        ...s,
        jobsQueued: next.filter((j) => j.state === "QUEUED").length,
        jobsCompleted: 0,
      }));
      return next;
    });
  };

  const handleStartBgWorker = (intervalMs?: number) => {
    const ms = intervalMs ?? bgSnap.workerIntervalMs;
    if (bgWorkerRef.current) {
      bgWorkerRef.current.postMessage({ type: "START", intervalMs: ms });
    } else if (typeof Worker !== "undefined") {
      try {
        const worker = new Worker(BG_WORKER_SCRIPT_URL);
        bgWorkerRef.current = worker;
        worker.onmessage = (event: MessageEvent) => {
          const msg = event.data ?? {};
          if (msg.type === "HEARTBEAT") {
            setBgSnap((prev) => ({
              ...prev,
              workerStatus: "RUNNING",
              workerTicks: msg.tick ?? prev.workerTicks + 1,
              workerDriftMs: msg.driftMs ?? 0,
              workerUptimeMs: msg.uptimeMs ?? prev.workerUptimeMs,
              workerLastDigest: msg.digestFnv64 ?? prev.workerLastDigest,
              workerLastHeartbeatIso: new Date(msg.timestampMs ?? Date.now()).toISOString(),
              avgJobMs: msg.avgJobMs ?? prev.avgJobMs,
            }));
            bgChannelRef.current?.postMessage({
              type: "BG_HEARTBEAT",
              tabId: bgTabIdRef.current,
              tick: msg.tick,
            });
          } else if (msg.type === "STATUS") {
            setBgSnap((prev) => ({
              ...prev,
              workerStatus: msg.running ? "RUNNING" : "PAUSED",
              workerIntervalMs: msg.intervalMs ?? prev.workerIntervalMs,
            }));
          } else if (msg.type === "JOB_DONE") {
            setBgJobs((prev) => {
              const next = prev.map((j) =>
                j.id === msg.jobId
                  ? {
                      ...j,
                      state: "COMPLETED" as const,
                      completedAtIso: new Date(msg.completedAtMs ?? Date.now()).toISOString(),
                      durationMs: msg.durationMs ?? 0,
                      checksumFnv64: msg.checksumFnv64 ?? null,
                      detail: msg.detail ?? null,
                    }
                  : j
              );
              setBgSnap((s) => ({
                ...s,
                jobsQueued: next.filter((j) => j.state === "QUEUED").length,
                jobsCompleted: next.filter((j) => j.state === "COMPLETED").length,
              }));
              return next;
            });
            appendBgLog(
              "BG_JOB",
              String(msg.jobId ?? "JOB"),
              `BG_RUNTIME:JOB:${msg.jobId}`,
              `${msg.kind} done in ${msg.durationMs}ms (${String(msg.checksumFnv64 ?? "").slice(0, 10)})`
            );
          }
        };
        worker.onerror = () => {
          worker.terminate();
          bgWorkerRef.current = null;
          startFallbackTimerLoop(ms);
        };
        worker.postMessage({ type: "START", intervalMs: ms });
        appendBgLog("BG_WORKER", "WEB_WORKER", `BG_RUNTIME:W_START:${Date.now()}`, `Started dedicated worker @ ${ms}ms`);
      } catch {
        startFallbackTimerLoop(ms);
      }
    } else {
      startFallbackTimerLoop(ms);
    }
  };

  const handlePauseBgWorker = () => {
    clearFallbackTimer();
    if (bgWorkerRef.current) {
      bgWorkerRef.current.postMessage({ type: "PAUSE" });
    }
    setBgSnap((prev) => ({ ...prev, workerStatus: "PAUSED" }));
    appendBgLog("BG_WORKER", "WEB_WORKER", `BG_RUNTIME:W_PAUSE:${Date.now()}`, "Worker loop paused by user");
  };

  const handleTickNowBgWorker = () => {
    if (bgWorkerRef.current) {
      bgWorkerRef.current.postMessage({ type: "TICK_NOW" });
    } else {
      setBgSnap((prev) => ({
        ...prev,
        workerTicks: prev.workerTicks + 1,
        workerLastHeartbeatIso: new Date().toISOString(),
        workerLastDigest: `MAN-${Date.now().toString(16).slice(-8)}`,
      }));
    }
  };

  const handleChangeBgInterval = (ms: number) => {
    setBgSnap((prev) => ({ ...prev, workerIntervalMs: ms }));
    if (bgWorkerRef.current) {
      bgWorkerRef.current.postMessage({ type: "SET_INTERVAL", intervalMs: ms });
    } else if (bgFallbackTimerRef.current !== null) {
      startFallbackTimerLoop(ms);
    }
  };

  const handleRegisterBgSw = async (silent = false) => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      setBgSnap((prev) => ({ ...prev, swStatus: "UNSUPPORTED" }));
      return;
    }
    setBgSnap((prev) => ({ ...prev, swStatus: "REGISTERING", swError: null }));
    try {
      const reg = await navigator.serviceWorker.register(BG_SW_SCRIPT_URL, { scope: "/" });
      bgSwRegRef.current = reg;
      const state = reg.active ? "ACTIVE" : reg.installing ? "INSTALLING" : "ACTIVE";
      setBgSnap((prev) => ({
        ...prev,
        swStatus: state,
        swScope: reg.scope,
        swError: null,
      }));
      reg.active?.postMessage({ type: "GET_STATUS" });
      appendBgLog("BG_SW", "SERVICE_WORKER", `BG_RUNTIME:SW_REG:${reg.scope}`, `Registered ${BG_SW_SCRIPT_URL} (${state})`);
      if (!silent) toast.success("ลงทะเบียน Service Worker เบื้องหลังสำเร็จ");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Service Worker registration blocked";
      setBgSnap((prev) => ({ ...prev, swStatus: "ERROR", swError: message }));
      appendBgLog("BG_SW", "SERVICE_WORKER", `BG_RUNTIME:SW_ERR:${Date.now()}`, `SW failed: ${message}`);
      if (!silent) toast.error("ลงทะเบียน Service Worker ไม่สำเร็จ", { description: message });
    }
  };

  const handlePingBgSw = () => {
    if (bgSwRegRef.current?.active) {
      bgSwRegRef.current.active.postMessage({ type: "PING" });
      toast.info("ส่งคำสั่ง PING ไปยัง Service Worker แล้ว");
    } else {
      toast.error("Service Worker ยังไม่พร้อมทำงาน — กดลงทะเบียน SW ก่อน");
    }
  };

  const acquireWakeLock = async () => {
    const nav = typeof navigator !== "undefined" ? (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void>; addEventListener: (e: string, cb: () => void) => void }> } }) : null;
    if (!nav?.wakeLock) return false;
    try {
      const lock = await nav.wakeLock.request("screen");
      bgWakeLockRef.current = lock;
      lock.addEventListener("release", () => {
        setBgSnap((prev) => ({ ...prev, wakeLockActive: false }));
      });
      setBgSnap((prev) => ({ ...prev, wakeLockActive: true }));
      return true;
    } catch {
      setBgSnap((prev) => ({ ...prev, wakeLockActive: false }));
      return false;
    }
  };

  const handleToggleWakeLock = async () => {
    if (bgWakeLockRef.current) {
      bgWakeLockWantedRef.current = false;
      await bgWakeLockRef.current.release().catch(() => undefined);
      bgWakeLockRef.current = null;
      setBgSnap((prev) => ({ ...prev, wakeLockActive: false }));
      appendBgLog("BG_WAKELOCK", "RELEASE", `BG_RUNTIME:WL_OFF:${Date.now()}`, "Screen Wake Lock released");
      toast.info("ปิด Screen Wake Lock แล้ว");
    } else {
      bgWakeLockWantedRef.current = true;
      const ok = await acquireWakeLock();
      if (ok) {
        appendBgLog("BG_WAKELOCK", "LOCKED", `BG_RUNTIME:WL_ON:${Date.now()}`, "Screen Wake Lock acquired");
        toast.success("เปิด Screen Wake Lock แล้ว");
      } else {
        bgWakeLockWantedRef.current = false;
        toast.error("เบราว์เซอร์หรืออุปกรณ์นี้ไม่อนุญาต Screen Wake Lock");
      }
    }
  };

  const handleEmitBgFrame = () => {
    bgSeqRef.current += 1n;
    const { frame } = buildBgRuntimeSe33Frame(bgSnap, bgSeqRef.current);
    setFrames((prev) => [frame, ...prev.slice(0, 99)]);
    setSelectedFrame(frame);
    toast.success("Emitted S.E.33 Frame for Background Runtime Circuit", {
      description: `Worker=${bgSnap.workerStatus} · Ticks=${bgSnap.workerTicks} · SW=${bgSnap.swStatus}`,
    });
  };

  const handleTriggerBgKhandha = () => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `BG_CIRCUIT:${bgSnap.workerStatus}:T${bgSnap.workerTicks}:SW_${bgSnap.swStatus}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for Background Circuit", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  // Auto-connect background runtime circuit on app mount
  useEffect(() => {
    if (typeof window === "undefined" || bgInitRef.current) return;
    bgInitRef.current = true;
    const caps = probeBgCapabilities();
    setBgCapabilities(caps);
    setBgSnap((prev) => ({
      ...prev,
      isOnline: caps.online,
      visibilityState: caps.visibilityState,
    }));

    // 1. Cross-Tab BroadcastChannel
    if (typeof BroadcastChannel !== "undefined") {
      try {
        const bc = new BroadcastChannel(BG_RUNTIME_CHANNEL_NAME);
        bgChannelRef.current = bc;
        bc.onmessage = (event: MessageEvent) => {
          const msg = event.data ?? {};
          if (msg.tabId && msg.tabId !== bgTabIdRef.current) {
            bgPeersRef.current.add(String(msg.tabId));
            setBgSnap((prev) => ({
              ...prev,
              peerTabsSeen: bgPeersRef.current.size,
              crossTabMessages: prev.crossTabMessages + 1,
            }));
          }
        };
        bc.postMessage({ type: "BG_TAB_HELLO", tabId: bgTabIdRef.current });
      } catch {
        // BroadcastChannel unsupported/blocked
      }
    }

    // 2. Service Worker message listener + registration
    const onSwMessage = (event: MessageEvent) => {
      const msg = event.data ?? {};
      if (msg.type === "SW_STATUS" && msg.stats) {
        setBgSnap((prev) => ({
          ...prev,
          swStatus: "ACTIVE",
          swSyncEvents: msg.stats.syncEvents ?? prev.swSyncEvents,
          swPeriodicEvents: msg.stats.periodicSyncEvents ?? prev.swPeriodicEvents,
          swFetchHandled: msg.stats.fetchHandled ?? prev.swFetchHandled,
        }));
      } else if (msg.type === "SW_BG_SYNC" || msg.type === "SW_PERIODIC_SYNC") {
        setBgSnap((prev) => ({
          ...prev,
          swSyncEvents: msg.stats?.syncEvents ?? prev.swSyncEvents + 1,
          swPeriodicEvents: msg.stats?.periodicSyncEvents ?? prev.swPeriodicEvents,
        }));
        handleFlushBgQueue();
      }
    };
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("message", onSwMessage);
      void handleRegisterBgSw(true);
    }

    // 3. Dedicated Web Worker auto-start
    handleStartBgWorker(2000);

    // 4. Page Lifecycle & Connectivity observers
    const onVisibility = () => {
      const vis = document.visibilityState === "hidden" ? "hidden" : "visible";
      setBgSnap((prev) => ({
        ...prev,
        visibilityState: vis,
        hiddenCount: vis === "hidden" ? prev.hiddenCount + 1 : prev.hiddenCount,
      }));
      appendBgLog(
        "BG_LIFECYCLE",
        vis.toUpperCase(),
        `BG_RUNTIME:VIS:${vis}:${new Date().toISOString().slice(0, 19)}`,
        `Page visibility changed -> ${vis}`
      );
      if (vis === "visible" && bgWakeLockWantedRef.current) {
        void acquireWakeLock();
      }
    };
    const onOnline = () => {
      setBgSnap((prev) => ({ ...prev, isOnline: true, reconnectCount: prev.reconnectCount + 1 }));
      appendBgLog("BG_LIFECYCLE", "ONLINE", `BG_RUNTIME:NET_ON:${Date.now()}`, "Network reconnected — flushing offline queue");
      handleFlushBgQueue();
    };
    const onOffline = () => {
      setBgSnap((prev) => ({ ...prev, isOnline: false }));
      appendBgLog("BG_LIFECYCLE", "OFFLINE", `BG_RUNTIME:NET_OFF:${Date.now()}`, "Network went offline — queuing new jobs");
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    return () => {
      clearFallbackTimer();
      bgWorkerRef.current?.terminate();
      bgWorkerRef.current = null;
      bgChannelRef.current?.close();
      bgChannelRef.current = null;
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("message", onSwMessage);
      }
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      void bgWakeLockRef.current?.release().catch(() => undefined);
      bgWakeLockRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Module 56: Live Compass Circuit on App Entry (DeviceOrientation + webkitCompassHeading + GPS Course)
  const initialCmpBundle = useRef(loadPersistedLiveCompassBundle());
  const [cmpStatus, setCmpStatus] = useState<CompassStatus>("IDLE");
  const [cmpReading, setCmpReading] = useState<CompassReading | null>(
    () => initialCmpBundle.current.history[0] ?? null
  );
  const [cmpHistory, setCmpHistory] = useState<CompassReading[]>(
    () => initialCmpBundle.current.history
  );
  const [cmpLedger, setCmpLedger] = useState<CompassLedgerEntry[]>(
    () => initialCmpBundle.current.ledger
  );
  const [cmpListening, setCmpListening] = useState<boolean>(false);
  const [cmpSmoothing, setCmpSmoothing] = useState<boolean>(true);
  const [cmpErrorMsg, setCmpErrorMsg] = useState<string | null>(null);
  const cmpSmoothRef = useRef<boolean>(true);
  const cmpPrevHeadingRef = useRef<number | null>(
    initialCmpBundle.current.history[0]?.headingDeg ?? null
  );
  const cmpLastRecordMsRef = useRef<number>(0);
  const cmpGotHardwareRef = useRef<boolean>(false);
  const cmpSeqRef = useRef<bigint>(96000n);
  const cmpHandlerRef = useRef<((ev: Event) => void) | null>(null);
  const cmpInitRef = useRef<boolean>(false);

  useEffect(() => {
    cmpSmoothRef.current = cmpSmoothing;
  }, [cmpSmoothing]);

  const cmpSummary: LiveCompassExportSummary = summarizeLiveCompassForExport({
    reading: cmpReading,
    status: cmpStatus,
    totalSamples: cmpHistory.length,
    ledger: cmpLedger,
  });

  useEffect(() => {
    savePersistedLiveCompassBundle({
      history: cmpHistory,
      ledger: cmpLedger,
      summary: cmpSummary,
    });
  }, [cmpHistory, cmpLedger, cmpSummary]);

  const appendCmpLog = (
    category: CompassLedgerEntry["category"],
    targetRef: string,
    dedupKey: string,
    summary: string
  ) => {
    setCmpLedger((prev) => {
      const res = appendCompassLedgerEntry(prev, { category, targetRef, dedupKey, summary });
      return res.appended ? res.ledger : prev;
    });
  };

  const detachCompassListeners = () => {
    if (typeof window === "undefined" || !cmpHandlerRef.current) return;
    window.removeEventListener("deviceorientationabsolute", cmpHandlerRef.current, true);
    window.removeEventListener("deviceorientation", cmpHandlerRef.current, true);
    cmpHandlerRef.current = null;
    setCmpListening(false);
  };

  const attachCompassListeners = () => {
    if (typeof window === "undefined" || !isDeviceOrientationSupported()) {
      setCmpStatus("UNSUPPORTED");
      setCmpErrorMsg("เบราว์เซอร์นี้ไม่รองรับ DeviceOrientationEvent สำหรับเข็มทิศ");
      return;
    }
    detachCompassListeners();
    const handler = (rawEvent: Event) => {
      const ev = rawEvent as unknown as OrientationLikeEvent;
      const isAbsoluteEvt = rawEvent.type === "deviceorientationabsolute";
      const parsed = parseOrientationEvent(
        { ...ev, absolute: isAbsoluteEvt || Boolean(ev.absolute) },
        true
      );
      if (!parsed) return;
      cmpGotHardwareRef.current = true;
      const smoothed = cmpSmoothRef.current
        ? circularSmoothHeading(cmpPrevHeadingRef.current, parsed.rawHeadingDeg, 0.25)
        : parsed.rawHeadingDeg;
      cmpPrevHeadingRef.current = smoothed;
      const now = Date.now();
      const reading = createCompassReading({
        rawHeadingDeg: parsed.rawHeadingDeg,
        smoothedHeadingDeg: smoothed,
        source: parsed.source,
        isTrueNorth: parsed.isTrueNorth,
        accuracyDeg: parsed.accuracyDeg,
        pitchBetaDeg: parsed.pitchBetaDeg,
        rollGammaDeg: parsed.rollGammaDeg,
        timestampMs: now,
      });
      setCmpReading(reading);
      setCmpErrorMsg(null);
      setCmpStatus(parsed.isTrueNorth ? "LIVE_TRUE_NORTH" : "LIVE_RELATIVE");
      if (now - cmpLastRecordMsRef.current >= 1500) {
        cmpLastRecordMsRef.current = now;
        setCmpHistory((prev) => [reading, ...prev].slice(0, 60));
        appendCmpLog(
          "CMP_SAMPLE",
          reading.readingId,
          `LIVE_COMPASS:SAMPLE:${reading.sha256}`,
          `${reading.source} ${reading.headingDeg.toFixed(1)}° ${reading.cardinalCode}`
        );
      }
    };
    cmpHandlerRef.current = handler;
    window.addEventListener("deviceorientationabsolute", handler, true);
    window.addEventListener("deviceorientation", handler, true);
    setCmpListening(true);
    setCmpStatus((prev) =>
      prev === "LIVE_TRUE_NORTH" || prev === "LIVE_RELATIVE" ? prev : "LISTENING"
    );
  };

  const handleEnableCompass = async (silentOnIosGate = false) => {
    if (!isDeviceOrientationSupported()) {
      setCmpStatus("UNSUPPORTED");
      setCmpErrorMsg("เบราว์เซอร์หรือสภาพแวดล้อมนี้ไม่รองรับเซ็นเซอร์เข็มทิศ");
      return;
    }
    if (requiresIosOrientationPermission()) {
      if (silentOnIosGate) {
        setCmpStatus("PERMISSION_REQUIRED_IOS");
        setCmpErrorMsg(
          "อุปกรณ์ iOS ต้องให้ผู้ใช้แตะปุ่ม \"เปิดเข็มทิศ / ขอสิทธิ์\" หนึ่งครั้งเพื่ออนุญาตเซ็นเซอร์ทิศทาง"
        );
        return;
      }
      const perm = await requestIosOrientationPermission();
      if (perm !== "granted") {
        setCmpStatus("PERMISSION_DENIED");
        setCmpErrorMsg("ผู้ใช้หรือเบราว์เซอร์ปฏิเสธสิทธิ์เข้าถึงเซ็นเซอร์เข็มทิศ");
        appendCmpLog(
          "CMP_PERMISSION",
          "IOS_DENIED",
          `LIVE_COMPASS:IOS_DENY:${Date.now()}`,
          "iOS DeviceOrientation permission denied"
        );
        toast.error("ไม่ได้รับสิทธิ์เข้าถึงเซ็นเซอร์เข็มทิศ");
        return;
      }
      appendCmpLog(
        "CMP_PERMISSION",
        "IOS_GRANTED",
        `LIVE_COMPASS:IOS_OK:${Date.now()}`,
        "iOS DeviceOrientation permission granted"
      );
    }
    setCmpErrorMsg(null);
    attachCompassListeners();
    if (!silentOnIosGate) {
      toast.success("เชื่อมต่อวงจรเข็มทิศแล้ว");
    }
  };

  const handlePauseCompass = () => {
    detachCompassListeners();
    setCmpStatus("IDLE");
    toast.info("พักการอ่านเซ็นเซอร์เข็มทิศแล้ว");
  };

  // Auto-connect compass circuit on app mount
  useEffect(() => {
    if (typeof window === "undefined" || cmpInitRef.current) return;
    cmpInitRef.current = true;
    void handleEnableCompass(true);
    const timeoutId = window.setTimeout(() => {
      if (!cmpGotHardwareRef.current) {
        setCmpStatus((prev) => (prev === "LISTENING" ? "NO_SENSOR_DATA" : prev));
      }
    }, 2500);
    return () => {
      window.clearTimeout(timeoutId);
      detachCompassListeners();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Bridge M54 GPS heading course as honest fallback when hardware magnetometer isn't active
  const latestGpsHeading =
    geoFixes[0]?.headingDeg !== null && geoFixes[0]?.headingDeg !== undefined
      ? geoFixes[0].headingDeg
      : null;

  useEffect(() => {
    if (cmpGotHardwareRef.current || latestGpsHeading === null) return;
    const gpsReading = createCompassReading({
      rawHeadingDeg: latestGpsHeading,
      source: "GPS_COURSE",
      isTrueNorth: true,
      accuracyDeg: null,
      pitchBetaDeg: null,
      rollGammaDeg: null,
    });
    setCmpReading(gpsReading);
    setCmpStatus("LIVE_GPS_COURSE");
    setCmpHistory((prev) => [gpsReading, ...prev].slice(0, 60));
    appendCmpLog(
      "CMP_SAMPLE",
      gpsReading.readingId,
      `LIVE_COMPASS:GPS:${gpsReading.sha256}`,
      `GPS course fallback ${gpsReading.headingDeg.toFixed(1)}° ${gpsReading.cardinalCode}`
    );
  }, [latestGpsHeading]);

  const handleEmitCompassFrame = () => {
    cmpSeqRef.current += 1n;
    const { frame } = buildLiveCompassSe33Frame(cmpReading, cmpStatus, cmpSeqRef.current);
    setFrames((prev) => [frame, ...prev.slice(0, 99)]);
    setSelectedFrame(frame);
    toast.success("Emitted S.E.33 Frame for Live Compass Circuit", {
      description: cmpReading
        ? `${cmpReading.headingDeg.toFixed(1)}° ${cmpReading.cardinalCode} (${cmpReading.source})`
        : `Status=${cmpStatus} (no sensor data yet)`,
    });
  };

  const handleTriggerCompassKhandha = () => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: cmpReading
        ? `LIVE_COMPASS:${cmpReading.cardinalCode}:${cmpReading.headingDeg.toFixed(1)}DEG`
        : `LIVE_COMPASS:STATUS=${cmpStatus}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for Live Compass", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleClearCompassHistory = () => {
    setCmpHistory([]);
    setCmpReading(null);
    cmpPrevHeadingRef.current = null;
    setCmpLedger(
      appendCompassLedgerEntry(createInitialCompassLedger(), {
        category: "CMP_CLEAR",
        targetRef: "USER_CLEAR",
        dedupKey: `LIVE_COMPASS:CLEAR:${new Date().toISOString()}`,
        summary: "User cleared local compass history",
      }).ledger
    );
    toast.success("ล้างประวัติเข็มทิศเรียบร้อยแล้ว");
  };

  useEffect(() => {
    savePersistedKhandhaBundle(khandhaState, khandhaTelemetry);
  }, [khandhaState, khandhaTelemetry]);

  useEffect(() => {
    savePartnerRegistry(partners);
  }, [partners]);

  useEffect(() => {
    saveAllocationBundle(allocationBundle);
  }, [allocationBundle]);

  useEffect(() => {
    saveMidTierBundle(midTierBundle);
  }, [midTierBundle]);

  useEffect(() => {
    saveTradeLedger(tradeLedger);
  }, [tradeLedger]);

  useEffect(() => {
    saveTimeCellBundle(timeCellBundle);
  }, [timeCellBundle]);

  // Sequence ID tracking
  const seqCounterRef = useRef<bigint>(2000n);

  // Select first frame on load if available
  useEffect(() => {
    if (frames.length > 0 && !selectedFrame) {
      setSelectedFrame(frames[0]);
    }
  }, []);

  // Real-time telemetry stream simulation generator
  useEffect(() => {
    if (!isStreaming) return;

    const intervalMs = Math.max(50, Math.floor(1000 / streamRateHz));
    const timer = setInterval(() => {
      const currentSeq = seqCounterRef.current++;
      const pTypes = [
        PayloadType.HEARTBEAT,
        PayloadType.STATE_SYNC,
        PayloadType.PINE_SCRIPT_SIGNAL,
        PayloadType.BIO_TELEMETRY,
      ];
      const pType = pTypes[Math.floor(Math.random() * pTypes.length)];

      let payloadObj: any = {};
      if (pType === PayloadType.HEARTBEAT) {
        payloadObj = { node: "STREAM_NODE_01", load: (Math.random() * 0.3).toFixed(2), status: "OPTIMAL" };
      } else if (pType === PayloadType.STATE_SYNC) {
        payloadObj = { symbol: "EKAD-USDT", vwap: 11.675, state: Math.random() > 0.5 ? 1 : -1 };
      } else if (pType === PayloadType.PINE_SCRIPT_SIGNAL) {
        payloadObj = { version: "0x01", magic: "0x33", price: 68420.5, sym: "EKAD_THz" };
      } else {
        payloadObj = { heart_rate_bpm: 60 + Math.floor(Math.random() * 30), resonance: 11.675 };
      }

      const payloadBytes = new TextEncoder().encode(JSON.stringify(payloadObj));
      const rawBuffer = encodeSE33Frame({
        sequenceId: currentSeq,
        payloadType: pType,
        flags: 0x05, // Active + Resonant
        payload: payloadBytes,
      });

      const decoded = decodeSE33Frame(rawBuffer, "STREAM_TRANSMITTER");

      setFrames((prev) => [decoded, ...prev.slice(0, 99)]); // Keep last 100 frames
    }, intervalMs);

    return () => clearInterval(timer);
  }, [isStreaming, streamRateHz]);

  const handleTransmitFrame = (newFrame: SE33FrameData) => {
    setFrames((prev) => [newFrame, ...prev]);
    setSelectedFrame(newFrame);
  };

  const handleOpenAiModal = (frame: SE33FrameData) => {
    setAiTargetFrame(frame);
    setAiModalOpen(true);
  };

  const handleExportCsvSuccess = (count: number) => {
    toast.success(`CSV Export Complete: ${count} frame${count === 1 ? "" : "s"} exported!`, {
      description: `Downloaded S.E.33 telemetry dataset containing ${count} filtered frame records.`,
      duration: 4000,
    });
  };

  const handleClearTelemetry = () => {
    setHeartRateHistory([]);
    toast.info("Bio-Telemetry Log Cleared", {
      description: "Heart rate and bio-resonance history has been reset.",
    });
  };

  // Calculate live stats
  const totalFramesCount = frames.length;
  const validFramesCount = frames.filter((f) => f.isValid).length;
  const integrityPercentage =
    totalFramesCount > 0 ? ((validFramesCount / totalFramesCount) * 100).toFixed(1) : "100.0";

  const avgLatencyNs =
    totalFramesCount > 0
      ? Math.round(frames.reduce((acc, f) => acc + (f.latencyNs || 0), 0) / totalFramesCount)
      : 0;

  // Calculate resonance index for individual frame
  const getFrameResonance = (f: SE33FrameData): number => {
    if (f.payloadParsed && typeof f.payloadParsed === "object") {
      if (typeof f.payloadParsed.resonance_index === "number") return f.payloadParsed.resonance_index;
      if (typeof f.payloadParsed.resonance === "number") {
        const val = f.payloadParsed.resonance;
        return val > 1.5 ? Math.min(1.0, val / 12.0) : val;
      }
      if (typeof f.payloadParsed.bioResonance === "number") {
        const val = f.payloadParsed.bioResonance;
        return val > 1.5 ? Math.min(1.0, val / 12.0) : val;
      }
    }
    if (!f.isValid || f.flagsParsed?.emergency) return 0.42;
    if (f.flagsParsed?.resonant) return 0.96;
    return 0.88;
  };

  // Average resonance index of last 10 received frames
  const recent10Frames = frames.slice(0, 10);
  const avgResonanceIndex =
    recent10Frames.length > 0
      ? recent10Frames.reduce((acc, f) => acc + getFrameResonance(f), 0) / recent10Frames.length
      : 0.95;

  const isLowResonance = avgResonanceIndex < 0.85;

  // Function to simulate a surge of corrupted / low-resonance frames for testing
  const handleSimulateLowResonanceSurge = () => {
    const lowResFrames: SE33FrameData[] = Array.from({ length: 8 }).map((_, i) => {
      const seq = seqCounterRef.current++;
      const badBuffer = encodeSE33Frame({
        sequenceId: seq,
        payloadType: PayloadType.STATE_SYNC,
        flags: 0x10, // Emergency flag
        payload: new TextEncoder().encode(
          JSON.stringify({ resonance_index: 0.45, warning: "HARMONIC_DISRUPTION" })
        ),
      });
      // corrupt checksum
      badBuffer[badBuffer.length - 1] ^= 0xff;
      return decodeSE33Frame(badBuffer, `LOW_RES_NODE_${i}`);
    });

    setFrames((prev) => [...lowResFrames, ...prev.slice(0, 92)]);
  };

  const handleEmitPartnerFrame = (partner: InstitutionalPartnerNode) => {
    const seqId = seqCounterRef.current++;
    const partnerFrame = buildPartnerSe33Frame(partner, seqId);
    setFrames((prev) => [partnerFrame, ...prev.slice(0, 99)]);
    setSelectedFrame(partnerFrame);
    toast.success(`Emitted S.E.33 Sync Frame for ${partner.nodeCode}`, {
      description: `Seq #${seqId.toString()} · Checksum: 0x${partnerFrame.checksum.toString(16).padStart(16, "0")}`,
    });
  };

  const handleTriggerKhandhaIntake = (partner: InstitutionalPartnerNode) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `PARTNER_ONBOARD:${partner.nodeCode}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success(`Khandha Intake Logged for ${partner.nodeCode}`, {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage} (SEQ=${nextState.ledger[0]?.seq ?? 1})`,
    });
  };

  const handleEmitAllocationFrame = (plan: ResourceAllocationPlan) => {
    const seqId = seqCounterRef.current++;
    const allocFrame = buildAllocationSe33Frame(plan, seqId);
    setFrames((prev) => [allocFrame, ...prev.slice(0, 99)]);
    setSelectedFrame(allocFrame);
  };

  const handleEmitMidTierFrame = (op: MidTierOperatorRecord) => {
    const seqId = seqCounterRef.current++;
    const opFrame = buildMidTierOperatorSe33Frame(op, seqId);
    setFrames((prev) => [opFrame, ...prev.slice(0, 99)]);
    setSelectedFrame(opFrame);
    toast.success(`Emitted S.E.33 Sync Frame for ${op.operatorCode}`, {
      description: `Seq #${seqId.toString()} · Node ${op.assignedNodeCode}`,
    });
  };

  const handleTriggerMidTierKhandha = (op: MidTierOperatorRecord) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `MID_TIER_ZH_TH:${op.operatorCode}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success(`Khandha Intake Logged for ${op.operatorCode}`, {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitTradeFrame = (rec: TradeTransactionRecord) => {
    const seqId = seqCounterRef.current++;
    const tradeFrame = buildTradeSe33Frame(rec, seqId);
    setFrames((prev) => [tradeFrame, ...prev.slice(0, 99)]);
    setSelectedFrame(tradeFrame);
    toast.success(`Emitted S.E.33 Trade Frame for ${rec.tradeCode}`, {
      description: `Seq #${seqId.toString()} · ${rec.exporterNode} -> ${rec.importerNode}`,
    });
  };

  const handleTriggerTradeKhandha = (rec: TradeTransactionRecord) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `TRADE_BRIDGE:${rec.tradeCode}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success(`Khandha Intake Logged for ${rec.tradeCode}`, {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitTimeCellFrame = (bundle: TimeCellBundle) => {
    const seqId = seqCounterRef.current++;
    const tcFrame = buildTimeCellSe33Frame(bundle, seqId);
    setFrames((prev) => [tcFrame, ...prev.slice(0, 99)]);
    setSelectedFrame(tcFrame);
    toast.success(`Emitted S.E.33 Sync Frame for ${bundle.cellId}`, {
      description: `Seq #${seqId.toString()} · Active SEQ=${bundle.activeSeq} · Verify=${bundle.verify}`,
    });
  };

  const handleTriggerTimeCellKhandha = (bundle: TimeCellBundle) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `TIME_CELL:${bundle.cellId}:SEQ${bundle.activeSeq}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success(`Khandha Intake Logged for ${bundle.cellId}`, {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitArayaFrame = (analysis: ArayaAnalysisResult) => {
    const seqId = seqCounterRef.current++;
    const arayaFrame = buildArayaSe33Frame(analysis, seqId);
    setFrames((prev) => [arayaFrame, ...prev.slice(0, 99)]);
    setSelectedFrame(arayaFrame);
    toast.success("Emitted S.E.33 Sync Frame for ARAYA Time Cell", {
      description: `Seq #${seqId.toString()} · Entries=${analysis.total_entries} · ON_CURVE=${analysis.curve_point.on_curve}`,
    });
  };

  const handleTriggerArayaKhandha = (analysis: ArayaAnalysisResult) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `ARAYA_CELL:${analysis.dominant_signal}:E${analysis.total_entries}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for ARAYA Time Cell", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitTgpscFrame = (tgpscLedger: TgpscEchoLedgerEvent[]) => {
    const seqId = seqCounterRef.current++;
    const tgpscFrame = buildTgpscSe33Frame(tgpscLedger, seqId);
    setFrames((prev) => [tgpscFrame, ...prev.slice(0, 99)]);
    setSelectedFrame(tgpscFrame);
    const head = tgpscLedger[tgpscLedger.length - 1];
    toast.success("Emitted S.E.33 Sync Frame for TGPSC Cell Time Echo", {
      description: `Seq #${seqId.toString()} · Events=${tgpscLedger.length} · Head=${head?.eventId ?? "GENESIS"}`,
    });
  };

  const handleTriggerTgpscKhandha = (tgpscLedger: TgpscEchoLedgerEvent[]) => {
    const head = tgpscLedger[tgpscLedger.length - 1];
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `TGPSC_ECHO:${head?.eventId ?? "GENESIS"}:N${tgpscLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for TGPSC Cell Time Echo", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitG01Frame = (g01Ledger: G01AuditLedgerEntry[], sim: G01SimulationResult) => {
    const seqId = seqCounterRef.current++;
    const g01Frame = buildG01Se33Frame(g01Ledger, sim, seqId);
    setFrames((prev) => [g01Frame, ...prev.slice(0, 99)]);
    setSelectedFrame(g01Frame);
    toast.success("Emitted S.E.33 Telemetry Frame for G01_NEXT", {
      description: `Seq #${seqId.toString()} · Coh=${sim.phaseCoherenceIndex.toFixed(3)} · Fib=${sim.epdcFate.cardiacFibroblastPct}%`,
    });
  };

  const handleTriggerG01Khandha = (g01Ledger: G01AuditLedgerEntry[], verdict: string) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `G01_NEXT:${verdict}:N${g01Ledger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for G01_NEXT Pathway", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitSpectroCropFrame = (
    vault: SpectroCropVaultEntry[],
    sim: SpectroCropSimResult
  ) => {
    const seqId = seqCounterRef.current++;
    const scFrame = buildSpectroCropSe33Frame(vault, sim, seqId);
    setFrames((prev) => [scFrame, ...prev.slice(0, 99)]);
    setSelectedFrame(scFrame);
    toast.success("Emitted S.E.33 Sync Frame for SpectraCrop Vault", {
      description: `Seq #${seqId.toString()} · Fv/Fm=${sim.fvFmRatio.toFixed(4)} · Entries=${vault.length}`,
    });
  };

  const handleTriggerSpectroCropKhandha = (
    vault: SpectroCropVaultEntry[],
    repo: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `SPECTROCROP_VAULT:${repo}:N${vault.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for SpectraCrop & GitHub Vault", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitVesicleFrame = (
    vesicleLedger: VesicleLedgerEntry[],
    sim: VesicleKaiAbcSimResult
  ) => {
    const seqId = seqCounterRef.current++;
    const vFrame = buildVesicleSe33Frame(vesicleLedger, sim, seqId);
    setFrames((prev) => [vFrame, ...prev.slice(0, 99)]);
    setSelectedFrame(vFrame);
    toast.success("Emitted S.E.33 Sync Frame for Vesicle Cell Time Echo", {
      description: `Seq #${seqId.toString()} · T=${sim.effectivePeriodHours}h · Phase=${sim.phaseDegrees}°`,
    });
  };

  const handleTriggerVesicleKhandha = (
    vesicleLedger: VesicleLedgerEntry[],
    capsuleId: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `${capsuleId}:N${vesicleLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for Vesicle Cell Time Echo", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitMitoMdpFrame = (mitoLedger: MitoMdpLedgerEntry[]) => {
    const seqId = seqCounterRef.current++;
    const mFrame = buildMitoMdpSe33Frame(mitoLedger, seqId);
    setFrames((prev) => [mFrame, ...prev.slice(0, 99)]);
    setSelectedFrame(mFrame);
    const head = mitoLedger[mitoLedger.length - 1];
    toast.success("Emitted S.E.33 Sync Frame for Mito-MDP Vesicle Echo", {
      description: `Seq #${seqId.toString()} · MDP=${head?.record.mdp_name ?? "HUMANIN"} · Vesicle=${head?.record.vesicle_class ?? "GUV"}`,
    });
  };

  const handleTriggerMitoMdpKhandha = (
    mitoLedger: MitoMdpLedgerEntry[],
    capsuleId: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `${capsuleId}:N${mitoLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for Mito-MDP Vesicle Echo", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitCrossSystemFrame = (crossState: CrossSystemChainState) => {
    const seqId = seqCounterRef.current++;
    const cFrame = buildCrossSystemSe33Frame(crossState, seqId);
    setFrames((prev) => [cFrame, ...prev.slice(0, 99)]);
    setSelectedFrame(cFrame);
    toast.success("Emitted S.E.33 Sync Frame for Cross-System Breeding Capsule", {
      description: `Seq #${seqId.toString()} · Records=${crossState.records.length} · Links=${crossState.links.length}`,
    });
  };

  const handleTriggerCrossSystemKhandha = (
    crossState: CrossSystemChainState,
    capsuleId: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `${capsuleId}:R${crossState.records.length}-L${crossState.links.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for Cross-System Breeding Capsule", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitSymphonyFrame = (symState: SymphonyState) => {
    const seqId = seqCounterRef.current++;
    const sFrame = buildSymphonySe33Frame(symState, seqId);
    setFrames((prev) => [sFrame, ...prev.slice(0, 99)]);
    setSelectedFrame(sFrame);
    toast.success("Emitted S.E.33 Sync Frame for Account-Wide Symphony Echo", {
      description: `Seq #${seqId.toString()} · Edges=${symState.edges.length} · Blocks=${symState.blockedAttemptsCount}`,
    });
  };

  const handleTriggerSymphonyKhandha = (
    symState: SymphonyState,
    capsuleId: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `${capsuleId}:E${symState.edges.length}-EV${symState.events.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for Account-Wide Symphony Echo", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitMamDeFrame = (mamLedger: MamDeLedgerEntry[]) => {
    const seqId = seqCounterRef.current++;
    const mFrame = buildMamDeSe33Frame(mamLedger, seqId);
    setFrames((prev) => [mFrame, ...prev.slice(0, 99)]);
    setSelectedFrame(mFrame);
    const head = mamLedger[mamLedger.length - 1];
    toast.success("Emitted S.E.33 Sync Frame for N001-MAM-DE-CORE", {
      description: `Seq #${seqId.toString()} · REST=${head?.record.phases[0].normalized.mdei ?? 0} · WORKLOAD=${head?.record.phases[1].normalized.mdei ?? 0}`,
    });
  };

  const handleTriggerMamDeKhandha = (
    mamLedger: MamDeLedgerEntry[],
    coreId: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `${coreId}:N${mamLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for N001-MAM-DE-CORE", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitAtpReserveFrame = (arcLedger: AtpReserveLedgerEntry[]) => {
    const seqId = seqCounterRef.current++;
    const aFrame = buildAtpReserveSe33Frame(arcLedger, seqId);
    setFrames((prev) => [aFrame, ...prev.slice(0, 99)]);
    setSelectedFrame(aFrame);
    const head = arcLedger[arcLedger.length - 1];
    toast.success("Emitted S.E.33 Sync Frame for MDEI / ATP Reserve Rule", {
      description: `Seq #${seqId.toString()} · REST ARC=${head?.record.phases[0].arc ?? 0} · WORKLOAD ARC=${head?.record.phases[1].arc ?? 0}`,
    });
  };

  const handleTriggerAtpReserveKhandha = (
    arcLedger: AtpReserveLedgerEntry[],
    ruleId: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `${ruleId}:N${arcLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for MDEI / ATP Reserve Central Rule", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitMasterTimeCellFrame = (masterLedger: MasterTimeCellLedgerEntry[]) => {
    const seqId = seqCounterRef.current++;
    const pFrame = buildMasterTimeCellSe33Frame(masterLedger, seqId);
    setFrames((prev) => [pFrame, ...prev.slice(0, 99)]);
    setSelectedFrame(pFrame);
    const head = masterLedger[masterLedger.length - 1];
    toast.success("Emitted S.E.33 Sync Frame for NS-TC-000001 (PULSAR)", {
      description: `Seq #${seqId.toString()} · Event=${head?.payload.eventId ?? "GENESIS"} · Phase=${head?.payload.tzm.pulsarPhaseDeg ?? 0}°`,
    });
  };

  const handleTriggerMasterTimeCellKhandha = (
    masterLedger: MasterTimeCellLedgerEntry[],
    cellId: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `${cellId}:PULSAR:N${masterLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for NS-TC-000001 (PULSAR)", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitPersonalHistoryFrame = (phLedger: PersonalHistoryLedgerEntry[]) => {
    const seqId = seqCounterRef.current++;
    const phFrame = buildPersonalHistorySe33Frame(phLedger, seqId);
    setFrames((prev) => [phFrame, ...prev.slice(0, 99)]);
    setSelectedFrame(phFrame);
    const head = phLedger[phLedger.length - 1];
    toast.success("Emitted S.E.33 Frame for PERSONAL-HISTORY / SHIVA-FAMILY-FORM", {
      description: `Seq #${seqId.toString()} · Record=${head?.record.recordId ?? "NONE"}`,
    });
  };

  const handleTriggerPersonalHistoryKhandha = (
    phLedger: PersonalHistoryLedgerEntry[],
    archiveId: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `${archiveId}:N${phLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for Personal History Archive", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitEmailManifestFrame = (emLedger: EmailManifestLedgerEntry[]) => {
    const seqId = seqCounterRef.current++;
    const emFrame = buildEmailManifestSe33Frame(emLedger, seqId);
    setFrames((prev) => [emFrame, ...prev.slice(0, 99)]);
    setSelectedFrame(emFrame);
    const gmailCount = emLedger.filter((e) => e.record.mailbox === "Gmail").length;
    const outlookCount = emLedger.filter((e) => e.record.mailbox === "Outlook").length;
    toast.success("Emitted S.E.33 Frame for Partial Email Attachment Manifest", {
      description: `Seq #${seqId.toString()} · Rows=${emLedger.length} (Gmail=${gmailCount}, Outlook=${outlookCount})`,
    });
  };

  const handleTriggerEmailManifestKhandha = (
    emLedger: EmailManifestLedgerEntry[],
    masterBoard: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `${masterBoard}:EMAIL_MANIFEST:N${emLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for Partial Email Attachment Manifest", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitNexusFrame = (nxLedger: UmbilicalNexusLedgerEntry[]) => {
    const seqId = seqCounterRef.current++;
    const nxFrame = buildNexusSe33Frame(nxLedger, seqId);
    setFrames((prev) => [nxFrame, ...prev.slice(0, 99)]);
    setSelectedFrame(nxFrame);
    const head = nxLedger[nxLedger.length - 1];
    toast.success("Emitted S.E.33 Frame for Umbilical Nexus Control Plane", {
      description: `Seq #${seqId.toString()} · Record=${head?.payload.recordId ?? "NONE"}`,
    });
  };

  const handleTriggerNexusKhandha = (
    nxLedger: UmbilicalNexusLedgerEntry[],
    controlPlaneId: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `${controlPlaneId}:N${nxLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for Umbilical Nexus Control Plane", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitPlacentaFrame = (pkLedger: PlacentaLedgerEntry[]) => {
    const seqId = seqCounterRef.current++;
    const pkFrame = buildPlacentaSe33Frame(pkLedger, seqId);
    setFrames((prev) => [pkFrame, ...prev.slice(0, 99)]);
    setSelectedFrame(pkFrame);
    const head = pkLedger[pkLedger.length - 1];
    toast.success("Emitted S.E.33 Frame for Global Placenta Control Plane", {
      description: `Seq #${seqId.toString()} · Event=${head?.record.eventId ?? "NONE"}`,
    });
  };

  const handleTriggerPlacentaKhandha = (
    pkLedger: PlacentaLedgerEntry[],
    systemName: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `${systemName}:N${pkLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for Global Placenta Control Plane", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitImmunoFrame = (ihLedger: ImmunohematologyLedgerEntry[]) => {
    const seqId = seqCounterRef.current++;
    const ihFrame = buildImmunohematologySe33Frame(ihLedger, seqId);
    setFrames((prev) => [ihFrame, ...prev.slice(0, 99)]);
    setSelectedFrame(ihFrame);
    const head = ihLedger[ihLedger.length - 1];
    toast.success("Emitted S.E.33 Frame for Immunohematology Reference Engine", {
      description: `Seq #${seqId.toString()} · Record=${head?.record.recordId ?? "NONE"}`,
    });
  };

  const handleTriggerImmunoKhandha = (
    ihLedger: ImmunohematologyLedgerEntry[],
    moduleName: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `${moduleName}:N${ihLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for Immunohematology Reference Engine", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitCirculationFrame = (bcLedger: BloodCirculationLedgerEntry[]) => {
    const seqId = seqCounterRef.current++;
    const bcFrame = buildBloodCirculationSe33Frame(bcLedger, seqId);
    setFrames((prev) => [bcFrame, ...prev.slice(0, 99)]);
    setSelectedFrame(bcFrame);
    const head = bcLedger[bcLedger.length - 1];
    toast.success("Emitted S.E.33 Frame for Blood Circulation Reference Engine", {
      description: `Seq #${seqId.toString()} · Record=${head?.record.recordId ?? "NONE"}`,
    });
  };

  const handleTriggerCirculationKhandha = (
    bcLedger: BloodCirculationLedgerEntry[],
    moduleName: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `${moduleName}:N${bcLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for Blood Circulation Reference Engine", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitUmbilicalCommandFrame = (ucLedger: UmbilicalCommandLedgerEntry[]) => {
    const seqId = seqCounterRef.current++;
    const ucFrame = buildUmbilicalCommandSe33Frame(ucLedger, seqId);
    setFrames((prev) => [ucFrame, ...prev.slice(0, 99)]);
    setSelectedFrame(ucFrame);
    const head = ucLedger[ucLedger.length - 1];
    toast.success("Emitted S.E.33 Frame for Umbilical Cord Command Set", {
      description: `Seq #${seqId.toString()} · Cmd=${head?.record.command ?? "NONE"}`,
    });
  };

  const handleTriggerUmbilicalCommandKhandha = (
    ucLedger: UmbilicalCommandLedgerEntry[],
    systemName: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `${systemName}:N${ucLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for Umbilical Cord Command Set", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitModule42Frame = (m42Ledger: Module42LedgerEntry[]) => {
    const seqId = seqCounterRef.current++;
    const frame = buildModule42Se33Frame(m42Ledger, seqId);
    setFrames((prev) => [frame, ...prev.slice(0, 99)]);
    setSelectedFrame(frame);
    toast.success("Emitted S.E.33 Frame for Module 42 Medical Lab", {
      description: `Seq #${seqId.toString()} · Entries=${m42Ledger.length}`,
    });
  };

  const handleEmitMusicFrame = (bpm: number, masterVolume: number, exportsCount: number) => {
    const seqId = seqCounterRef.current++;
    const frame = buildMusicSe33Frame(bpm, masterVolume, exportsCount, seqId);
    setFrames((prev) => [frame, ...prev.slice(0, 99)]);
    setSelectedFrame(frame);
    toast.success("Emitted S.E.33 Frame for Multi-Track Music Engine", {
      description: `Seq #${seqId.toString()} · ${bpm} BPM | Vol ${Math.round(masterVolume * 100)}%`,
    });
  };

  const handleEmitUnifiedNoteFrame = (uniLedger: UnifiedNoteEntry[]) => {
    const seqId = seqCounterRef.current++;
    const frame = buildUnifiedNoteSe33Frame(uniLedger, seqId);
    setFrames((prev) => [frame, ...prev.slice(0, 99)]);
    setSelectedFrame(frame);
    toast.success("Emitted S.E.33 Frame for Unified Master Note", {
      description: `Seq #${seqId.toString()} · Entries=${uniLedger.length}`,
    });
  };

  const handleTriggerUnifiedKhandha = (label: string, entriesCount: number) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `${label}:N${entriesCount}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for Unified Master Note", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitWeiboFrame = (wLedger: WeiboSnapshotLedgerEntry[]) => {
    const seqId = seqCounterRef.current++;
    const frame = buildWeiboSnapshotSe33Frame(wLedger, seqId);
    setFrames((prev) => [frame, ...prev.slice(0, 99)]);
    setSelectedFrame(frame);
    toast.success("Emitted S.E.33 Frame for Weibo Late Snapshot (2026-12-12)", {
      description: `Seq #${seqId.toString()} · Entries=${wLedger.length}`,
    });
  };

  const handleTriggerWeiboKhandha = (
    wLedger: WeiboSnapshotLedgerEntry[],
    recordId: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `${recordId}:N${wLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for Weibo Late Snapshot", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitRun081Frame = (rLedger: Run081LedgerEntry[]) => {
    const seqId = seqCounterRef.current++;
    const frame = buildRun081Se33Frame(rLedger, seqId);
    setFrames((prev) => [frame, ...prev.slice(0, 99)]);
    setSelectedFrame(frame);
    toast.success("Emitted S.E.33 Frame for RUN081 Portable Cell", {
      description: `Seq #${seqId.toString()} · Entries=${rLedger.length}`,
    });
  };

  const handleTriggerRun081Khandha = (
    rLedger: Run081LedgerEntry[],
    currentRun: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `NS_TC_000001:${currentRun}:N${rLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for RUN081 Portable Cell", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitHagfishFrame = (hLedger: HagfishScbLedgerEntry[]) => {
    const seqId = seqCounterRef.current++;
    const frame = buildHagfishScbSe33Frame(hLedger, seqId);
    setFrames((prev) => [frame, ...prev.slice(0, 99)]);
    setSelectedFrame(frame);
    toast.success("Emitted S.E.33 Frame for HAGFISH: THE SCB HUNT (RUN083)", {
      description: `Seq #${seqId.toString()} · Entries=${hLedger.length}`,
    });
  };

  const handleTriggerHagfishKhandha = (
    hLedger: HagfishScbLedgerEntry[],
    currentRun: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `HAGFISH_SCB_HUNT:${currentRun}:N${hLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for HAGFISH: THE SCB HUNT", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitNebulaFrame = (nLedger: NebulaCapsuleLedgerEntry[]) => {
    const seqId = seqCounterRef.current++;
    const frame = buildNebulaCapsuleSe33Frame(nLedger, seqId);
    setFrames((prev) => [frame, ...prev.slice(0, 99)]);
    setSelectedFrame(frame);
    toast.success("Emitted S.E.33 Frame for NEBULA Account-Wide Master Capsule", {
      description: `Seq #${seqId.toString()} · Entries=${nLedger.length}`,
    });
  };

  const handleTriggerNebulaKhandha = (
    nLedger: NebulaCapsuleLedgerEntry[],
    label: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `NEBULA_MASTER:${label}:N${nLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for NEBULA Master Capsule", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitRun097AFrame = (rLedger: Run097ALedgerEntry[]) => {
    const seqId = seqCounterRef.current++;
    const frame = buildRun097ASe33Frame(rLedger, seqId);
    setFrames((prev) => [frame, ...prev.slice(0, 99)]);
    setSelectedFrame(frame);
    toast.success("Emitted S.E.33 Frame for RUN097-A Memory Reconciliation", {
      description: `Seq #${seqId.toString()} · Entries=${rLedger.length}`,
    });
  };

  const handleTriggerRun097AKhandha = (
    rLedger: Run097ALedgerEntry[],
    label: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `RUN097A_RECON:${label}:N${rLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for RUN097-A Addendum", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitSyntheticFrame = (
    system: SyntheticCancerSystemState,
    sLedger: SyntheticLineageLedgerEntry[]
  ) => {
    const seqId = seqCounterRef.current++;
    const frame = buildSyntheticLineageSe33Frame(system, sLedger, seqId);
    setFrames((prev) => [frame, ...prev.slice(0, 99)]);
    setSelectedFrame(frame);
    toast.success("Emitted S.E.33 Frame for Synthetic Lineage Sim", {
      description: `Seq #${seqId.toString()} · Gen=${system.generation} · Cells=${system.cells.length}`,
    });
  };

  const handleTriggerSyntheticKhandha = (
    sLedger: SyntheticLineageLedgerEntry[],
    label: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `SYNTH_LINEAGE:${label}:N${sLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for Synthetic Lineage Sim", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitXrFrame = (snapshot: TokenSupplyXRSnapshot) => {
    const seqId = seqCounterRef.current++;
    const frame = buildTokenSupplyXrSe33Frame(snapshot, seqId);
    setFrames((prev) => [frame, ...prev.slice(0, 99)]);
    setSelectedFrame(frame);
    toast.success("Emitted S.E.33 Frame for TokenSupplyXR", {
      description: `Seq #${seqId.toString()} · Supply=${snapshot.supplyInfo.totalSupply.toLocaleString("en-US")} XR`,
    });
  };

  const handleTriggerXrKhandha = (
    snapshot: TokenSupplyXRSnapshot,
    label: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `TOKEN_XR:${label}:M${snapshot.mintEvents.length}_B${snapshot.burnEvents.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for TokenSupplyXR", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitCellularEnergyFrame = (
    evaluation: CellularEnergyEvaluation,
    cLedger: CellularEnergyLedgerEntry[]
  ) => {
    const seqId = seqCounterRef.current++;
    const frame = buildCellularEnergySe33Frame(evaluation, cLedger, seqId);
    setFrames((prev) => [frame, ...prev.slice(0, 99)]);
    setSelectedFrame(frame);
    toast.success("Emitted S.E.33 Frame for Cellular Energy Stress Engine", {
      description: `Seq #${seqId.toString()} · Outcome=${evaluation.outcome.state}`,
    });
  };

  const handleTriggerCellularEnergyKhandha = (
    cLedger: CellularEnergyLedgerEntry[],
    label: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `CELL_ENERGY:${label}:N${cLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for Cellular Energy Response", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitEntityGraphFrame = (gLedger: EntityGraphLedgerEntry[]) => {
    const seqId = seqCounterRef.current++;
    const frame = buildEntityGraphSe33Frame(gLedger, seqId);
    setFrames((prev) => [frame, ...prev.slice(0, 99)]);
    setSelectedFrame(frame);
    toast.success("Emitted S.E.33 Frame for Entity Relationship Graph", {
      description: `Seq #${seqId.toString()} · 11 Nodes (A..K) · 10 Edges`,
    });
  };

  const handleTriggerEntityGraphKhandha = (
    gLedger: EntityGraphLedgerEntry[],
    label: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `ENTITY_GRAPH:${label}:N${gLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for Entity Verification Graph", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitBiophiliaFrame = (
    analysis: NlsEntropyAnalysis,
    bLedger: BiophiliaLedgerEntry[]
  ) => {
    const seqId = seqCounterRef.current++;
    const frame = buildBiophiliaSe33Frame(analysis, bLedger, seqId);
    setFrames((prev) => [frame, ...prev.slice(0, 99)]);
    setSelectedFrame(frame);
    toast.success("Emitted S.E.33 Frame for Biophilia NLS Simulator", {
      description: `Seq #${seqId.toString()} · Interval=${analysis.interval} pts (${analysis.processCode})`,
    });
  };

  const handleTriggerBiophiliaKhandha = (
    analysis: NlsEntropyAnalysis,
    bLedger: BiophiliaLedgerEntry[],
    label: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `BIOPHILIA_NLS:${label}:N${bLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for Biophilia NLS Simulator", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage} (${analysis.compensationCode})`,
    });
  };

  const handleEmitCircuitFrame = (
    sim: FullCircuitSimulationResult,
    cLedger: CircuitLedgerEntry[]
  ) => {
    const seqId = seqCounterRef.current++;
    const frame = buildCircuitSe33Frame(sim, cLedger, seqId);
    setFrames((prev) => [frame, ...prev.slice(0, 99)]);
    setSelectedFrame(frame);
    toast.success("Emitted S.E.33 Frame for ISHA System Circuit", {
      description: `Seq #${seqId.toString()} · ${sim.inductorMode} · ${sim.reprinter.carrier}`,
    });
  };

  const handleTriggerCircuitKhandha = (
    sim: FullCircuitSimulationResult,
    cLedger: CircuitLedgerEntry[],
    label: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `ISHA_CIRCUIT:${label}:N${cLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for ISHA System Circuit", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage} (${sim.cybernetic.processCode})`,
    });
  };

  const handleEmitStellaAsmFrame = (sLedger: StellaAsmLedgerEntry[]) => {
    const seqId = seqCounterRef.current++;
    const frame = buildStellaAsmSe33Frame(sLedger, seqId);
    setFrames((prev) => [frame, ...prev.slice(0, 99)]);
    setSelectedFrame(frame);
    toast.success("Emitted S.E.33 Frame for STELLA AArch64 Engine", {
      description: `Seq #${seqId.toString()} · 7 Entities / 6 Relations / 0 Verified`,
    });
  };

  const handleTriggerStellaAsmKhandha = (
    sLedger: StellaAsmLedgerEntry[],
    label: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `STELLA_AARCH64:${label}:N${sLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for STELLA AArch64 Engine", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitCircuitBusFrame = (
    bLedger: CircuitBusLedgerEntry[],
    state: UnifiedSystemCircuitState
  ) => {
    const seqId = seqCounterRef.current++;
    const frame = buildCircuitBusSe33Frame(bLedger, state, seqId);
    setFrames((prev) => [frame, ...prev.slice(0, 99)]);
    setSelectedFrame(frame);
    toast.success("Emitted S.E.33 Frame for Unified System Circuit Bus", {
      description: `Seq #${seqId.toString()} · 6 Nodes · BUS_A≠BUS_B`,
    });
  };

  const handleTriggerCircuitBusKhandha = (
    bLedger: CircuitBusLedgerEntry[],
    state: UnifiedSystemCircuitState,
    label: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `CIRCUIT_BUS:${label}:N${bLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for Unified System Circuit Bus", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage} (${state.busA.energyEval.outcome.state})`,
    });
  };

  const handleEmitEvolutionFrame = (
    eLedger: EvolutionLedgerEntry[],
    eParams: EvolutionParams,
    gen: number
  ) => {
    const seqId = seqCounterRef.current++;
    const frame = buildEvolutionSe33Frame(eLedger, eParams, gen, seqId);
    setFrames((prev) => [frame, ...prev.slice(0, 99)]);
    setSelectedFrame(frame);
    toast.success("Emitted S.E.33 Frame for Self-Improvement Loop", {
      description: `Seq #${seqId.toString()} · Gen #${gen} · BUS_B_IMMUTABLE`,
    });
  };

  const handleTriggerEvolutionKhandha = (
    eLedger: EvolutionLedgerEntry[],
    gen: number,
    fitness: number,
    label: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `EVO_LOOP:${label}:FIT=${fitness}:N${eLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for Self-Improvement Loop", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage} (Gen #${gen})`,
    });
  };

  const handleEmitDiscoveryFrame = (dLedger: StellaDiscoveryLedgerEntry[]) => {
    const seqId = seqCounterRef.current++;
    const frame = buildDiscoverySe33Frame(dLedger, seqId);
    setFrames((prev) => [frame, ...prev.slice(0, 99)]);
    setSelectedFrame(frame);
    toast.success("Emitted S.E.33 Frame for STELLA Self-Discovery", {
      description: `Seq #${seqId.toString()} · 7 Modules / 13 Edges / 0 Missing`,
    });
  };

  const handleTriggerDiscoveryKhandha = (
    dLedger: StellaDiscoveryLedgerEntry[],
    label: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `STELLA_DISCOVERY:${label}:N${dLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for STELLA Self-Discovery", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitExternalFrame = (eLedger: ExternalCircuitLedgerEntry[]) => {
    const seqId = seqCounterRef.current++;
    const frame = buildExternalCircuitSe33Frame(eLedger, seqId);
    setFrames((prev) => [frame, ...prev.slice(0, 99)]);
    setSelectedFrame(frame);
    toast.success("Emitted S.E.33 Frame for External Circuit Gateway", {
      description: `Seq #${seqId.toString()} · 7 Slots · DRY_RUN_ONLY`,
    });
  };

  const handleTriggerExternalKhandha = (
    eLedger: ExternalCircuitLedgerEntry[],
    label: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `EXT_GATEWAY:${label}:N${eLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for External Circuit Gateway", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitSignalFrame = (
    frame: SE33FrameData,
    _packet: SignalExportPacket
  ) => {
    setFrames((prev) => [frame, ...prev.slice(0, 99)]);
    setSelectedFrame(frame);
  };

  const handleTriggerSignalTxKhandha = (
    txLedger: SignalTxLedgerEntry[],
    packetSeq: number,
    label: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `SIGNAL_TX:${label}:PKT${packetSeq}:N${txLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for Live Signal TX", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage} (PKT #${packetSeq})`,
    });
  };

  const handleEmitInboundFrame = (
    frame: SE33FrameData,
    _sample: InboundCircuitSample
  ) => {
    setFrames((prev) => [frame, ...prev.slice(0, 99)]);
    setSelectedFrame(frame);
  };

  const handleTriggerInboundKhandha = (
    rxLedger: InboundBridgeLedgerEntry[],
    sample: InboundCircuitSample
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `INBOUND_RX:${sample.sourceId}:${sample.primaryMetricName}=${sample.primaryMetricValue ?? "NA"}:N${rxLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for Inbound External Bridge", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage} (${sample.sourceId})`,
    });
  };

  const handleEmitAllPortFrame = (frame: SE33FrameData, _label: string) => {
    setFrames((prev) => [frame, ...prev.slice(0, 99)]);
    setSelectedFrame(frame);
  };

  const handleTriggerAllPortKhandha = (label: string) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `ALL_PORT:${label}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged from Unified Patchbay", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage} (${label})`,
    });
  };

  const handleEmitNebulaCoreFrame = (frame: SE33FrameData, vm: NebulaVmState) => {
    setFrames((prev) => [frame, ...prev.slice(0, 99)]);
    setSelectedFrame(frame);
    toast.success("Emitted S.E.33 Frame for NEBULA Unified Core", {
      description: `Cycles=${vm.cycles} · Events=${vm.eventCount}/128 · Issues=${vm.issues}`,
    });
  };

  const handleTriggerNebulaCoreKhandha = (
    ncLedger: NebulaCoreLedgerEntry[],
    vm: NebulaVmState,
    label: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `NEBULA_CORE:${label}:CYC${vm.cycles}:EV${vm.eventCount}:N${ncLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for NEBULA Unified Core", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitNebulaFlowFrame = (frame: SE33FrameData, flow: NebulaFlowState) => {
    setFrames((prev) => [frame, ...prev.slice(0, 99)]);
    setSelectedFrame(frame);
    toast.success("Emitted S.E.33 Frame for NEBULA Approval Flow", {
      description: `Round=#${flow.round} · Node=${flow.currentNode} · Decision=${flow.decision}`,
    });
  };

  const handleTriggerNebulaFlowKhandha = (
    nfLedger: NebulaFlowLedgerEntry[],
    flow: NebulaFlowState,
    label: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `NEBULA_FLOW:${label}:NODE=${flow.currentNode}:N${nfLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for Governance Flowchart", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitNebulaLabFrame = (frame: SE33FrameData, lab: NebulaLabState) => {
    setFrames((prev) => [frame, ...prev.slice(0, 99)]);
    setSelectedFrame(frame);
    toast.success("Emitted S.E.33 Frame for NEBULA Safe Sandbox Lab", {
      description: `Stage=${lab.stage} · Runs=${lab.runCount} · Events=${lab.events.length}`,
    });
  };

  const handleTriggerNebulaLabKhandha = (
    labLedger: NebulaLabLedgerEntry[],
    lab: NebulaLabState,
    label: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `NEBULA_LAB:${label}:STAGE=${lab.stage}:EV${lab.events.length}:N${labLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for NEBULA Safe Sandbox Lab", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitNebulaFactoryFrame = (
    frame: SE33FrameData,
    store: FactoryStoreState
  ) => {
    setFrames((prev) => [frame, ...prev.slice(0, 99)]);
    setSelectedFrame(frame);
    toast.success("Emitted S.E.33 Frame for NEBULA Artifact Factory", {
      description: `Products=${store.products.length} · Events=${store.registryEvents.length}`,
    });
  };

  const handleTriggerNebulaFactoryKhandha = (
    fLedger: FactoryLedgerEntry[],
    store: FactoryStoreState,
    label: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `NEBULA_FACTORY:${label}:P${store.products.length}:EV${store.registryEvents.length}:N${fLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for Artifact Factory", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitBioenergeticsFrame = (
    frame: SE33FrameData,
    run: BioenergeticsRunResult
  ) => {
    setFrames((prev) => [frame, ...prev.slice(0, 99)]);
    setSelectedFrame(frame);
    toast.success("Emitted S.E.33 Frame for Bioenergetics 3-Layer", {
      description: `Mode=${run.mode} · ${run.nSpikes} spikes · peakForce=${run.peakForce.toFixed(2)}`,
    });
  };

  const handleTriggerBioenergeticsKhandha = (
    bLedger: BioenergeticsLedgerEntry[],
    run: BioenergeticsRunResult,
    label: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `BIOENERGETICS:${label}:F=${run.peakForce.toFixed(2)}:N${bLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for Bioenergetics 3-Layer", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitIcbFrame = (
    frame: SE33FrameData,
    result: CircuitEvolveResult
  ) => {
    setFrames((prev) => [frame, ...prev.slice(0, 99)]);
    setSelectedFrame(frame);
    toast.success("Emitted S.E.33 Frame for Integrated Bio Circuit", {
      description: `Epochs=${result.epochs} · FinalForce=${result.finalMeanForce.toFixed(3)} · Events=${result.eventCount}`,
    });
  };

  const handleTriggerIcbKhandha = (
    iLedger: IntegratedCircuitLedgerEntry[],
    result: CircuitEvolveResult,
    label: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `ICB:${label}:F=${result.finalMeanForce.toFixed(3)}:N${iLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for Integrated Bio Circuit", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleEmitHazardFrame = (
    frame: SE33FrameData,
    assessment: HazardAssessment
  ) => {
    setFrames((prev) => [frame, ...prev.slice(0, 99)]);
    setSelectedFrame(frame);
    toast.success("Emitted S.E.33 Frame for Hazard Sentinel", {
      description: `${assessment.state} · ${assessment.hazard} · SIM_ONLY`,
    });
  };

  const handleTriggerHazardKhandha = (
    hLedger: HazardLedgerEntry[],
    assessment: HazardAssessment,
    label: string
  ) => {
    const nextTelemetry: KhandhaTelemetryInput = {
      ...khandhaTelemetry,
      stimulusLabel: `HAZARD:${label}:${assessment.state}:${assessment.hazard}:N${hLedger.length}`,
    };
    const nextState = advanceKhandhaStage(khandhaState, nextTelemetry);
    setKhandhaTelemetry(nextTelemetry);
    setKhandhaState(nextState);
    toast.success("Khandha Intake Logged for Hazard Sentinel", {
      description: `Stage: ${khandhaState.currentStage} -> ${nextState.currentStage}`,
    });
  };

  const handleGlobalConsolidatedExport = () => {
    try {
      const markdown = generateMasterExportMarkdown({
        activeMainTab,
        isStreaming,
        streamRateHz,
        frames,
        heartRateHistory,
        bpmThresholdBounds,
        hrUnit,
        avgLatencyNs,
        integrityPercentage,
        avgResonanceIndex,
        partnerNodes: partners,
        resourceAllocation: allocationBundle.activePlan,
        midTierOperators: midTierBundle.operators,
        tradeLedger,
        timeCellSynthesis: timeCellBundle,
        arayaTimeCell: arayaSummary,
        tgpscTimeEcho: tgpscSummary,
        g01NextCircadian: g01Summary,
        spectroCropSync: spectroCropSummary,
        vesicleCellTimeEcho: vesicleSummary,
        mitoMdpVesicleEcho: mitoMdpSummary,
        crossSystemBreeding: crossSystemSummary,
        symphonyEcho: symphonySummary,
        mamDeCore: mamDeSummary,
        atpReserveCentral: atpReserveSummary,
        masterTimeCellPulsar: masterTimeCellSummary,
        personalHistoryShiva: personalHistorySummary,
        emailAttachmentManifest: emailManifestSummary,
        umbilicalNexus: umbilicalNexusSummary,
        placentaKnowledge: placentaKnowledgeSummary,
        immunohematology: immunoSummary,
        bloodCirculation: circulationSummary,
        umbilicalCommandSet: umbilicalCommandSummary,
        module42MedicalLab: module42Summary,
        multiTrackMusic: musicSummary,
        unifiedMasterNote: unifiedNoteSummary,
        weiboLateSnapshot: weiboSnapshotSummary,
        run081PortableCell: run081Summary,
        hagfishScbHunt: hagfishScbSummary,
        nebulaMasterCapsule: nebulaMasterSummary,
        run097MemoryReconciliation: run097ASummary,
        syntheticLineageSim: syntheticLineageSummary,
        tokenSupplyXr: tokenSupplyXrSummary,
        cellularEnergyStress: cellularEnergySummary,
        entityGraphEwbg: entityGraphSummary,
        biophiliaNls: biophiliaSummary,
        ishaCircuit: ishaCircuitSummary,
        stellaAarch64: stellaAsmSummary,
        systemCircuitBus: circuitBusSummary,
        selfImprovementLoop: evolutionSummary,
        stellaSelfDiscovery: discoverySummary,
        externalSystemCircuit: externalCircuitSummary,
        signalExportTx: signalTxSummary,
        inboundExternalBridge: inboundBridgeSummary,
        unifiedAllPortCircuit: allPortSummary,
        nebulaUnifiedCore: nebulaCoreSummary,
        nebulaApprovalFlow: nebulaFlowSummary,
        liveGeolocation: liveGeoSummary,
        backgroundRuntimeCircuit: bgSummary,
        liveCompassCircuit: cmpSummary,
        nebulaSafeLab: nebulaLabSummary,
        nebulaArtifactFactory: nebulaFactorySummary,
        bioenergeticsLayers: bioenergeticsSummary,
        integratedBioCircuit: icbSummary,
        hazardSentinel: hazardSummary,
      });

      const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const dateStamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
      const fileName = `ekadonis_1copybox_master_v16_${dateStamp}.md`;

      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);

      toast.success("Global Consolidated Export Complete", {
        description: `Downloaded ${fileName} (1-COPY-BOX MASTER v16.0).`,
        duration: 4000,
      });
    } catch (error) {
      toast.error("Global Consolidated Export Failed", {
        description:
          error instanceof Error ? error.message : "Unable to generate consolidated Markdown export.",
      });
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-cyan-500/30">
      <Toaster position="top-right" theme="dark" richColors closeButton />
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      {/* Top Protocol Navbar */}
      <header className="bg-slate-950/90 border-b border-slate-800/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-gradient-to-br from-cyan-500/20 to-indigo-500/20 border border-cyan-500/40 rounded-xl text-cyan-400 shadow-lg shadow-cyan-500/10">
              <Cpu className="w-6 h-6 animate-pulse-subtle" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-mono text-lg font-bold tracking-tight bg-gradient-to-r from-cyan-300 via-indigo-200 to-purple-300 bg-clip-text text-transparent">
                  S.E.33 PROTOCOL INSPECTOR
                </h1>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-500/10 text-cyan-300 border border-cyan-500/30">
                  v1.0.0 (0x33)
                </span>
              </div>
              <p className="text-xs text-slate-400 font-mono">
                The Ekadonis Code — Binary Frame Simulator & Telemetry Studio
              </p>
            </div>
          </div>

          {/* Quick Metrics Bar & Visual Warning Badge */}
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
            {/* Visual Resonance Warning Badge */}
            {isLowResonance ? (
              <div className="flex items-center gap-2 bg-red-950/80 border border-red-500/80 text-red-200 px-3 py-1.5 rounded-xl shadow-lg shadow-red-500/20 animate-pulse">
                <AlertTriangle className="w-4 h-4 text-red-400 animate-bounce" />
                <span>
                  LOW RESONANCE: <strong className="text-white font-mono">{avgResonanceIndex.toFixed(3)}</strong> (&lt;0.85)
                </span>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-500/30 text-red-100 border border-red-400/50">
                  ADAPTATION REQUIRED
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2 bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 px-3 py-1.5 rounded-xl">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>
                  Resonance (10-Frame Avg): <strong className="text-white font-mono">{avgResonanceIndex.toFixed(3)}</strong>
                </span>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                  EQUILIBRIUM OK
                </span>
              </div>
            )}

            {/* Test Trigger Button for Low Resonance */}
            <button
              type="button"
              onClick={handleSimulateLowResonanceSurge}
              className="px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-amber-300 border border-slate-800 hover:border-amber-500/40 rounded-xl transition flex items-center gap-1.5 cursor-pointer text-[11px] whitespace-nowrap shrink-0"
              title="Inject 8 low-resonance (<0.85) frames to test red pulsing warning badge"
            >
              <RefreshCw className="w-3.5 h-3.5 text-amber-400" /> Test Low Resonance
            </button>

            {/* Global Consolidated Export Button */}
            <button
              type="button"
              onClick={handleGlobalConsolidatedExport}
              className="px-3 py-1.5 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 hover:text-white border border-cyan-500/40 hover:border-cyan-400/70 rounded-xl transition flex items-center gap-1.5 cursor-pointer text-[11px] font-semibold shadow-sm shadow-cyan-500/10 whitespace-nowrap shrink-0"
              title="Download full consolidated system state & bio-audit ledger as 1-COPY-BOX MASTER v16.0 Markdown"
            >
              <Download className="w-3.5 h-3.5 text-cyan-300" />
              <span>Global Consolidated Export</span>
            </button>

            {/* Khandha Loop Header Status Overlay Toggle */}
            <button
              type="button"
              onClick={() => setKhandhaOverlayOpen((prev) => !prev)}
              className={`px-3 py-1.5 rounded-xl transition flex items-center gap-1.5 cursor-pointer text-[11px] font-semibold border whitespace-nowrap shrink-0 ${
                khandhaOverlayOpen
                  ? "bg-indigo-500/25 text-indigo-100 border-indigo-400/70"
                  : "bg-slate-900 hover:bg-slate-800 text-indigo-300 border-slate-800 hover:border-indigo-500/40"
              }`}
              title="Toggle 5-stage Khandha Lifecycle status overlay (Impulse -> Buffer -> Wisdom -> Action -> Learning)"
            >
              <Brain className="w-3.5 h-3.5 text-indigo-400" />
              <span>Khandha: {khandhaState.currentStage}</span>
            </button>

            {/* Live Location Header Badge */}
            <button
              type="button"
              onClick={() => setActiveMainTab("live_geolocation")}
              className={`px-3 py-1.5 rounded-xl transition flex items-center gap-1.5 cursor-pointer text-[11px] font-semibold border whitespace-nowrap shrink-0 ${
                geoFixes[0]
                  ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/50 hover:bg-emerald-500/30"
                  : geoStatus === "REQUESTING"
                    ? "bg-cyan-500/20 text-cyan-200 border-cyan-400/50"
                    : "bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700"
              }`}
              title="เปิดหน้าตำแหน่งปัจจุบันขณะเข้าแอพพลิเคชัน"
            >
              <MapPin className="w-3.5 h-3.5 text-emerald-400" />
              <span>
                {geoFixes[0]
                  ? `${geoFixes[0].lat.toFixed(4)}, ${geoFixes[0].lng.toFixed(4)}`
                  : geoStatus === "REQUESTING"
                    ? "Locating..."
                    : "Location"}
              </span>
            </button>

            {/* Background Runtime Header Badge */}
            <button
              type="button"
              onClick={() => setActiveMainTab("background_runtime_circuit")}
              className={`px-3 py-1.5 rounded-xl transition flex items-center gap-1.5 cursor-pointer text-[11px] font-semibold border whitespace-nowrap shrink-0 ${
                bgSnap.workerStatus === "RUNNING" || bgSnap.workerStatus === "FALLBACK_TIMER"
                  ? "bg-cyan-500/20 text-cyan-200 border-cyan-400/50 hover:bg-cyan-500/30"
                  : "bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700"
              }`}
              title="เปิดวงจรระบบทำงานเบื้องหลัง (Web Worker + Service Worker + Queue)"
            >
              <Cpu className="w-3.5 h-3.5 text-cyan-400" />
              <span>BG: {bgSnap.workerTicks}t</span>
            </button>

            {/* Live Compass Header Badge */}
            <button
              type="button"
              onClick={() => setActiveMainTab("live_compass_circuit")}
              className={`px-3 py-1.5 rounded-xl transition flex items-center gap-1.5 cursor-pointer text-[11px] font-semibold border whitespace-nowrap shrink-0 ${
                cmpReading
                  ? "bg-indigo-500/20 text-indigo-200 border-indigo-400/50 hover:bg-indigo-500/30"
                  : "bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700"
              }`}
              title="เปิดวงจรเข็มทิศอัตโนมัติขณะเข้าแอพพลิเคชัน"
            >
              <Compass className="w-3.5 h-3.5 text-indigo-400" />
              <span>
                {cmpReading
                  ? `${Math.round(cmpReading.headingDeg)}° ${cmpReading.cardinalCode}`
                  : "Compass"}
              </span>
            </button>

            <div className="flex items-center gap-4 bg-slate-900/80 border border-slate-800 px-4 py-1.5 rounded-xl">
              <div className="flex items-center gap-2">
                <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-slate-400">Stream:</span>
                <span className="text-emerald-400 font-bold">{isStreaming ? "ONLINE" : "PAUSED"}</span>
              </div>
              <div className="h-3 w-px bg-slate-800" />
              <div>
                <span className="text-slate-400">Latency:</span>{" "}
                <span className="text-cyan-300 font-bold">{avgLatencyNs}ns</span>
              </div>
              <div className="h-3 w-px bg-slate-800" />
              <div>
                <span className="text-slate-400">Integrity:</span>{" "}
                <span className="text-emerald-400 font-bold">{integrityPercentage}%</span>
              </div>
            </div>
          </div>
        </div>

        {/* Dedicated Khandha Loop Status Overlay Panel */}
        {khandhaOverlayOpen && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-4">
            <KhandhaLoopMonitor
              compact
              state={khandhaState}
              telemetry={khandhaTelemetry}
              onStateChange={setKhandhaState}
              onTelemetryChange={setKhandhaTelemetry}
              onClose={() => setKhandhaOverlayOpen(false)}
            />
          </div>
        )}
      </header>

      {/* Primary Module Navigation Tabs */}
      <div className="bg-slate-900/60 border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex space-x-1 overflow-x-auto text-xs font-mono py-2">
          <button
            onClick={() => setActiveMainTab("inspector")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer ${
              activeMainTab === "inspector"
                ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-lg shadow-cyan-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Layers className="w-4 h-4" /> Header Inspector & Stream Log
          </button>

          <button
            onClick={() => setActiveMainTab("generator")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer ${
              activeMainTab === "generator"
                ? "bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-lg shadow-amber-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Zap className="w-4 h-4" /> Frame Generator & Corruption
          </button>

          <button
            onClick={() => setActiveMainTab("wave")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer ${
              activeMainTab === "wave"
                ? "bg-purple-500/20 text-purple-300 border border-purple-500/40 shadow-lg shadow-purple-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Radio className="w-4 h-4 text-purple-400" /> THz Wave Resonant Studio
          </button>

          <button
            onClick={() => setActiveMainTab("code")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer ${
              activeMainTab === "code"
                ? "bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 shadow-lg shadow-indigo-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Code2 className="w-4 h-4" /> Code Transpiler (Py/Go/C#/Pine)
          </button>

          <button
            onClick={() => setActiveMainTab("book")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer ${
              activeMainTab === "book"
                ? "bg-purple-500/20 text-purple-300 border border-purple-500/40 shadow-lg shadow-purple-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <BookOpen className="w-4 h-4" /> "The Ekadonis Code" (20 Ch.)
          </button>

          <button
            onClick={() => setActiveMainTab("bio")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "bio"
                ? "bg-rose-500/20 text-rose-300 border border-rose-500/40 shadow-lg shadow-rose-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Heart className="w-4 h-4 text-rose-400" /> Bio-Telemetry Form (30-250 BPM)
          </button>

          <button
            onClick={() => setActiveMainTab("genetics")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "genetics"
                ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-lg shadow-cyan-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Dna className="w-4 h-4 text-cyan-400" /> Population Genetics &amp; Bio-Audit
          </button>

          <button
            onClick={() => setActiveMainTab("quality")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "quality"
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-lg shadow-emerald-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <ClipboardCheck className="w-4 h-4 text-emerald-400" /> Quality &amp; Six Sigma CAPA
          </button>

          <button
            onClick={() => setActiveMainTab("clinic")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer ${
              activeMainTab === "clinic"
                ? "bg-teal-500/20 text-teal-300 border border-teal-500/40 shadow-lg shadow-teal-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Building2 className="w-4 h-4 text-teal-400" /> Clinic & E-Box Records
          </button>

          <button
            onClick={() => setActiveMainTab("partners")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "partners"
                ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-lg shadow-cyan-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Globe2 className="w-4 h-4 text-cyan-400" /> UNESCO China &amp; Partners
          </button>

          <button
            onClick={() => setActiveMainTab("resources")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "resources"
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-lg shadow-emerald-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Sliders className="w-4 h-4 text-emerald-400" /> Resource Allocation
          </button>

          <button
            onClick={() => setActiveMainTab("mid_tier")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "mid_tier"
                ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-lg shadow-cyan-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Languages className="w-4 h-4 text-cyan-400" /> ZH-TH Mid-Tier Selection
          </button>

          <button
            onClick={() => setActiveMainTab("trade")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "trade"
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-lg shadow-emerald-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <ArrowLeftRight className="w-4 h-4 text-emerald-400" /> Trade Bridge (TH-CN)
          </button>

          <button
            onClick={() => setActiveMainTab("araya")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "araya"
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-lg shadow-emerald-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Sparkles className="w-4 h-4 text-emerald-400" /> ARAYA Global Time Cell
          </button>

          <button
            onClick={() => setActiveMainTab("tgpsc")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "tgpsc"
                ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-lg shadow-cyan-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-cyan-400" /> TGPSC Cell Time Echo
          </button>

          <button
            onClick={() => setActiveMainTab("g01_next")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "g01_next"
                ? "bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-lg shadow-amber-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Sun className="w-4 h-4 text-amber-400" /> G01_NEXT (Circadian → EPDC)
          </button>

          <button
            onClick={() => setActiveMainTab("spectrocrop")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "spectrocrop"
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-lg shadow-emerald-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Leaf className="w-4 h-4 text-emerald-400" /> SpectraCrop &amp; GitHub Vault
          </button>

          <button
            onClick={() => setActiveMainTab("vesicle")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "vesicle"
                ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-lg shadow-cyan-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <FlaskConical className="w-4 h-4 text-cyan-400" /> Vesicle Time Echo (KaiABC)
          </button>

          <button
            onClick={() => setActiveMainTab("mito_mdp")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "mito_mdp"
                ? "bg-purple-500/20 text-purple-300 border border-purple-500/40 shadow-lg shadow-purple-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Dna className="w-4 h-4 text-purple-400" /> Mito-MDP Vesicle Echo
          </button>

          <button
            onClick={() => setActiveMainTab("cross_system")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "cross_system"
                ? "bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-lg shadow-amber-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Sparkles className="w-4 h-4 text-amber-400" /> Cross-System Breeding (N001)
          </button>

          <button
            onClick={() => setActiveMainTab("symphony")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "symphony"
                ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-lg shadow-cyan-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Network className="w-4 h-4 text-cyan-400" /> Symphony Echo (176 Repos)
          </button>

          <button
            onClick={() => setActiveMainTab("mam_de")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "mam_de"
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-lg shadow-emerald-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Activity className="w-4 h-4 text-emerald-400" /> N001-MAM-DE-CORE (MDEI)
          </button>

          <button
            onClick={() => setActiveMainTab("atp_reserve")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "atp_reserve"
                ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-lg shadow-cyan-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <BatteryCharging className="w-4 h-4 text-cyan-400" /> ATP Reserve Central (ARC)
          </button>

          <button
            onClick={() => setActiveMainTab("pulsar_cell")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "pulsar_cell"
                ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-lg shadow-cyan-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Clock className="w-4 h-4 text-cyan-400" /> NS-TC-000001 (PULSAR)
          </button>

          <button
            onClick={() => setActiveMainTab("personal_shiva")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "personal_shiva"
                ? "bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-lg shadow-amber-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <BookOpen className="w-4 h-4 text-amber-400" /> Shiva Family Archive (2025)
          </button>

          <button
            onClick={() => setActiveMainTab("email_manifest")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "email_manifest"
                ? "bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-lg shadow-amber-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Mail className="w-4 h-4 text-amber-400" /> Email Manifest (28)
          </button>

          <button
            onClick={() => setActiveMainTab("umbilical_nexus")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "umbilical_nexus"
                ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-lg shadow-cyan-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Network className="w-4 h-4 text-cyan-400" /> Umbilical Nexus (NS-TC)
          </button>

          <button
            onClick={() => setActiveMainTab("placenta_knowledge")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "placenta_knowledge"
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-lg shadow-emerald-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Layers className="w-4 h-4 text-emerald-400" /> Placenta Knowledge (12D)
          </button>

          <button
            onClick={() => setActiveMainTab("immunohematology")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "immunohematology"
                ? "bg-rose-500/20 text-rose-300 border border-rose-500/40 shadow-lg shadow-rose-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Droplets className="w-4 h-4 text-rose-400" /> Immunohematology (ISBT)
          </button>

          <button
            onClick={() => setActiveMainTab("blood_circulation")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "blood_circulation"
                ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-lg shadow-cyan-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <HeartPulse className="w-4 h-4 text-cyan-400" /> Blood Circulation (40)
          </button>

          <button
            onClick={() => setActiveMainTab("umbilical_command_set")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "umbilical_command_set"
                ? "bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 shadow-lg shadow-indigo-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Terminal className="w-4 h-4 text-indigo-400" /> Cord Cmd &amp; STAT1 (41.12)
          </button>

          <button
            onClick={() => setActiveMainTab("unified_master_note")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "unified_master_note"
                ? "bg-cyan-500/25 text-cyan-200 border border-cyan-400/60 shadow-lg shadow-cyan-500/15"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <FlaskConical className="w-4 h-4 text-cyan-400" /> Master Note 42 &amp; Music
          </button>

          <button
            onClick={() => setActiveMainTab("weibo_snapshot")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "weibo_snapshot"
                ? "bg-amber-500/25 text-amber-200 border border-amber-400/60 shadow-lg shadow-amber-500/15"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <BarChart3 className="w-4 h-4 text-amber-400" /> Weibo Snapshot (12-12)
          </button>

          <button
            onClick={() => setActiveMainTab("run081_cell")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "run081_cell"
                ? "bg-cyan-500/25 text-cyan-200 border border-cyan-400/60 shadow-lg shadow-cyan-500/15"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <GitPullRequest className="w-4 h-4 text-cyan-400" /> RUN081 Portable Cell
          </button>

          <button
            onClick={() => setActiveMainTab("hagfish_scb_hunt")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "hagfish_scb_hunt"
                ? "bg-emerald-500/25 text-emerald-200 border border-emerald-400/60 shadow-lg shadow-emerald-500/15"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Compass className="w-4 h-4 text-emerald-400" /> Hagfish SCB Hunt (RUN083)
          </button>

          <button
            onClick={() => setActiveMainTab("nebula_master_capsule")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "nebula_master_capsule"
                ? "bg-violet-500/25 text-violet-200 border border-violet-400/60 shadow-lg shadow-violet-500/15"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Network className="w-4 h-4 text-violet-400" /> Nebula Master (RUN091)
          </button>

          <button
            onClick={() => setActiveMainTab("run097_memory_reconciliation")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "run097_memory_reconciliation"
                ? "bg-sky-500/25 text-sky-200 border border-sky-400/60 shadow-lg shadow-sky-500/15"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <ClipboardCheck className="w-4 h-4 text-sky-400" /> RUN097-A Memory (DRAFT)
          </button>

          <button
            onClick={() => setActiveMainTab("synthetic_lineage_sim")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "synthetic_lineage_sim"
                ? "bg-fuchsia-500/25 text-fuchsia-200 border border-fuchsia-400/60 shadow-lg shadow-fuchsia-500/15"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Dna className="w-4 h-4 text-fuchsia-400" /> Synthetic Lineage Sim
          </button>

          <button
            onClick={() => setActiveMainTab("token_supply_xr")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "token_supply_xr"
                ? "bg-amber-500/25 text-amber-200 border border-amber-400/60 shadow-lg shadow-amber-500/15"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Zap className="w-4 h-4 text-amber-400" /> XR Token Supply
          </button>

          <button
            onClick={() => setActiveMainTab("cellular_energy_stress")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "cellular_energy_stress"
                ? "bg-teal-500/25 text-teal-200 border border-teal-400/60 shadow-lg shadow-teal-500/15"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <BatteryCharging className="w-4 h-4 text-teal-400" /> Cellular Energy Stress
          </button>

          <button
            onClick={() => setActiveMainTab("entity_graph_ewbg")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "entity_graph_ewbg"
                ? "bg-sky-500/25 text-sky-200 border border-sky-400/60 shadow-lg shadow-sky-500/15"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Network className="w-4 h-4 text-sky-400" /> Entity Graph (A4M/EWBG)
          </button>

          <button
            onClick={() => setActiveMainTab("biophilia_nls_sim")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "biophilia_nls_sim"
                ? "bg-rose-500/25 text-rose-200 border border-rose-400/60 shadow-lg shadow-rose-500/15"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Activity className="w-4 h-4 text-rose-400" /> Biophilia NLS Sim
          </button>

          <button
            onClick={() => setActiveMainTab("isha_system_circuit")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "isha_system_circuit"
                ? "bg-indigo-500/25 text-indigo-200 border border-indigo-400/60 shadow-lg shadow-indigo-500/15"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Cpu className="w-4 h-4 text-indigo-400" /> ISHA System Circuit
          </button>

          <button
            onClick={() => setActiveMainTab("stella_aarch64_engine")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "stella_aarch64_engine"
                ? "bg-cyan-500/25 text-cyan-200 border border-cyan-400/60 shadow-lg shadow-cyan-500/15"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Terminal className="w-4 h-4 text-cyan-400" /> STELLA AArch64 Core
          </button>

          <button
            onClick={() => setActiveMainTab("system_circuit_bus")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "system_circuit_bus"
                ? "bg-emerald-500/25 text-emerald-200 border border-emerald-400/60 shadow-lg shadow-emerald-500/15"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Network className="w-4 h-4 text-emerald-400" /> System Circuit Bus
          </button>

          <button
            onClick={() => setActiveMainTab("self_improvement_loop")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "self_improvement_loop"
                ? "bg-violet-500/25 text-violet-200 border border-violet-400/60 shadow-lg shadow-violet-500/15"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Sparkles className="w-4 h-4 text-violet-400" /> Self-Improvement Loop
          </button>

          <button
            onClick={() => setActiveMainTab("stella_self_discovery")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "stella_self_discovery"
                ? "bg-sky-500/25 text-sky-200 border border-sky-400/60 shadow-lg shadow-sky-500/15"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Compass className="w-4 h-4 text-sky-400" /> STELLA Discovery
          </button>

          <button
            onClick={() => setActiveMainTab("external_system_circuit")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "external_system_circuit"
                ? "bg-emerald-500/25 text-emerald-200 border border-emerald-400/60 shadow-lg shadow-emerald-500/15"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Globe2 className="w-4 h-4 text-emerald-400" /> External Airlock
          </button>

          <button
            onClick={() => setActiveMainTab("signal_export_transmitter")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "signal_export_transmitter"
                ? "bg-emerald-500/25 text-emerald-200 border border-emerald-400/60 shadow-lg shadow-emerald-500/15"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Radio className="w-4 h-4 text-emerald-400 animate-pulse" /> Signal TX Live
          </button>

          <button
            onClick={() => setActiveMainTab("inbound_external_bridge")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "inbound_external_bridge"
                ? "bg-cyan-500/25 text-cyan-200 border border-cyan-400/60 shadow-lg shadow-cyan-500/15"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Download className="w-4 h-4 text-cyan-400" /> Inbound RX Live
          </button>

          <button
            onClick={() => setActiveMainTab("unified_all_port_circuit")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "unified_all_port_circuit"
                ? "bg-emerald-500/30 text-emerald-100 border border-emerald-400/70 shadow-lg shadow-emerald-500/20"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Layers className="w-4 h-4 text-emerald-300" /> All-Port Circuit (15)
          </button>

          <button
            onClick={() => setActiveMainTab("nebula_unified_core")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "nebula_unified_core"
                ? "bg-cyan-500/30 text-cyan-100 border border-cyan-400/70 shadow-lg shadow-cyan-500/20"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Terminal className="w-4 h-4 text-cyan-300" /> NEBULA Core (ASM)
          </button>

          <button
            onClick={() => setActiveMainTab("nebula_approval_flow")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "nebula_approval_flow"
                ? "bg-violet-500/30 text-violet-100 border border-violet-400/70 shadow-lg shadow-violet-500/20"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <GitPullRequest className="w-4 h-4 text-violet-300" /> Flowchart A→M
          </button>

          <button
            onClick={() => setActiveMainTab("live_geolocation")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "live_geolocation"
                ? "bg-emerald-500/30 text-emerald-100 border border-emerald-400/70 shadow-lg shadow-emerald-500/20"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <MapPin className="w-4 h-4 text-emerald-300" /> Live Location
          </button>

          <button
            onClick={() => setActiveMainTab("background_runtime_circuit")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "background_runtime_circuit"
                ? "bg-cyan-500/30 text-cyan-100 border border-cyan-400/70 shadow-lg shadow-cyan-500/20"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Cpu className="w-4 h-4 text-cyan-300" /> Background Circuit
          </button>

          <button
            onClick={() => setActiveMainTab("live_compass_circuit")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "live_compass_circuit"
                ? "bg-indigo-500/30 text-indigo-100 border border-indigo-400/70 shadow-lg shadow-indigo-500/20"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Compass className="w-4 h-4 text-indigo-300" /> Live Compass
          </button>

          <button
            onClick={() => setActiveMainTab("nebula_safe_lab")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "nebula_safe_lab"
                ? "bg-emerald-500/30 text-emerald-100 border border-emerald-400/70 shadow-lg shadow-emerald-500/20"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <FlaskConical className="w-4 h-4 text-emerald-300" /> Safe Sandbox Lab
          </button>

          <button
            onClick={() => setActiveMainTab("nebula_artifact_factory")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "nebula_artifact_factory"
                ? "bg-sky-500/30 text-sky-100 border border-sky-400/70 shadow-lg shadow-sky-500/20"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Terminal className="w-4 h-4 text-sky-300" /> Artifact Factory
          </button>

          <button
            onClick={() => setActiveMainTab("bioenergetics_layers")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "bioenergetics_layers"
                ? "bg-emerald-500/30 text-emerald-100 border border-emerald-400/70 shadow-lg shadow-emerald-500/20"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Activity className="w-4 h-4 text-emerald-300" /> Bioenergetics 3L
          </button>

          <button
            onClick={() => setActiveMainTab("integrated_bio_circuit")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "integrated_bio_circuit"
                ? "bg-amber-500/30 text-amber-100 border border-amber-400/70 shadow-lg shadow-amber-500/20"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <GitBranch className="w-4 h-4 text-amber-300" /> Integrated Circuit
          </button>

          <button
            onClick={() => setActiveMainTab("hazard_sentinel")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "hazard_sentinel"
                ? "bg-rose-500/30 text-rose-100 border border-rose-400/70 shadow-lg shadow-rose-500/20"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <AlertTriangle className="w-4 h-4 text-rose-300" /> Hazard Sentinel
          </button>

          <button
            onClick={() => setActiveMainTab("time_cell")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "time_cell"
                ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-lg shadow-cyan-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Clock className="w-4 h-4 text-cyan-400" /> Time Cell Synthesis (NS-TC)
          </button>

          <button
            onClick={() => setActiveMainTab("plasma")}
            className={`px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === "plasma"
                ? "bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-lg shadow-amber-500/10"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/50"
            }`}
          >
            <Flame className="w-4 h-4 text-amber-400 animate-pulse" /> Argon Arc Plasma (Field Reversal)
          </button>
        </div>
      </div>

      {/* Main Content Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* MODULE 1: Inspector & Stream Log */}
        {activeMainTab === "inspector" && (
          <div className="space-y-6">
            <HeaderInspector
              frame={selectedFrame}
              frames={frames}
              onAnalyzeWithAi={handleOpenAiModal}
            />

            <FrameLogTable
              frames={frames}
              selectedFrameId={selectedFrame?.id || null}
              onSelectFrame={(f) => setSelectedFrame(f)}
              isStreaming={isStreaming}
              onToggleStreaming={() => setIsStreaming(!isStreaming)}
              streamRateHz={streamRateHz}
              onChangeStreamRate={(hz) => setStreamRateHz(hz)}
              onClearLogs={() => {
                setFrames([]);
                setSelectedFrame(null);
              }}
              onLoadSamples={() => {
                const samples = createSampleFrames();
                setFrames(samples);
                setSelectedFrame(samples[0]);
              }}
              onExportCsvSuccess={handleExportCsvSuccess}
            />
          </div>
        )}

        {/* MODULE 2: Generator & Corruption Testing */}
        {activeMainTab === "generator" && (
          <div className="space-y-6">
            <FrameGenerator
              onTransmitFrame={handleTransmitFrame}
              nextSeqId={seqCounterRef.current++}
              onAddHeartRateEntry={handleAddHeartRateEntry}
              heartRateHistory={heartRateHistory}
              onClearTelemetry={handleClearTelemetry}
            />

            <HeaderInspector
              frame={selectedFrame}
              frames={frames}
              onAnalyzeWithAi={handleOpenAiModal}
            />
          </div>
        )}

        {/* MODULE 3: Terahertz Wave Resonant Dynamics Studio */}
        {activeMainTab === "wave" && (
          <div className="space-y-6">
            <WaveResonanceStudio
              streamRateHz={streamRateHz}
              isStreaming={isStreaming}
              frames={frames}
            />
          </div>
        )}

        {/* MODULE 4: Cross-Language Code Transpiler */}
        {activeMainTab === "code" && (
          <div className="space-y-6">
            <CodeGenerator />
          </div>
        )}

        {/* MODULE 4: Ekadonis Code 20-Chapter Book Viewer */}
        {activeMainTab === "book" && (
          <div className="space-y-6">
            <EkadonisBookViewer />
          </div>
        )}

        {/* MODULE 5: Bio-Telemetry Manual Entry Form & Recharts Analytics */}
        {activeMainTab === "bio" && (
          <div className="space-y-6">
            {/* Bio-Telemetry Unit Toggle Control Bar */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 font-mono text-xs shadow-lg">
              <div className="flex items-center gap-2.5">
                <Activity className="w-4 h-4 text-rose-400" />
                <span className="font-bold text-slate-200 uppercase tracking-wider">
                  Heart Rate Display Unit
                </span>
                <span className="text-[11px] text-slate-400 hidden sm:inline">
                  Convert historical cardiac telemetry across BPM, BPS, or R-R interval
                </span>
              </div>

              <div
                role="group"
                aria-label="Heart rate unit selector"
                className="inline-flex items-center bg-slate-950 border border-slate-800 rounded-lg p-1 gap-1"
              >
                {(
                  [
                    { id: "BPM", label: "BPM", title: "Beats per Minute (BPM)" },
                    { id: "BPS", label: "BPS", title: "Beats per Second (Hz / BPS)" },
                    { id: "MS_INTERVAL", label: "R-R (ms)", title: "Estimated R-R Interval (ms)" },
                  ] as const
                ).map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setHrUnit(option.id)}
                    title={option.title}
                    className={`px-3 py-1.5 rounded-md font-bold transition cursor-pointer ${
                      hrUnit === option.id
                        ? "bg-rose-500/20 text-rose-200 border border-rose-500/50 shadow-sm shadow-rose-500/10"
                        : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <BioTelemetryCharts
              heartRateHistory={heartRateHistory}
              onClearTelemetry={handleClearTelemetry}
              onRestoreTelemetry={(restored) => setHeartRateHistory(restored)}
              thresholdBounds={bpmThresholdBounds}
              onChangeThresholdBounds={setBpmThresholdBounds}
              hrUnit={hrUnit}
              onChangeHrUnit={setHrUnit}
            />

            <HeartRateTrends
              heartRateHistory={heartRateHistory}
              lowThreshold={bpmThresholdBounds.low}
              highThreshold={bpmThresholdBounds.high}
            />

            <HeartRatePrediction
              heartRateHistory={heartRateHistory}
              lowThreshold={bpmThresholdBounds.low}
              highThreshold={bpmThresholdBounds.high}
              bpmThresholdBounds={bpmThresholdBounds}
            />

            <HeartRateHeatmap
              heartRateHistory={heartRateHistory}
              lowThreshold={bpmThresholdBounds.low}
              highThreshold={bpmThresholdBounds.high}
            />

            <FrameGenerator
              onTransmitFrame={handleTransmitFrame}
              nextSeqId={seqCounterRef.current++}
              onAddHeartRateEntry={handleAddHeartRateEntry}
              heartRateHistory={heartRateHistory}
              onClearTelemetry={handleClearTelemetry}
            />
          </div>
        )}

        {/* MODULE 6: Population Genetics & Bio-Audit Simulator */}
        {activeMainTab === "genetics" && (
          <div className="space-y-6">
            <PopulationGeneticsLab />
          </div>
        )}

        {/* MODULE 7: Quality & Six Sigma CAPA Manager */}
        {activeMainTab === "quality" && (
          <div className="space-y-6">
            <QualityCapaManager />
          </div>
        )}

        {/* MODULE 8: Clinic & E-Box Practice Management */}
        {activeMainTab === "clinic" && (
          <div className="space-y-6">
            <ClinicManagementView
              khandhaState={khandhaState}
              khandhaTelemetry={khandhaTelemetry}
              onKhandhaStateChange={setKhandhaState}
              onKhandhaTelemetryChange={setKhandhaTelemetry}
            />
          </div>
        )}

        {/* MODULE 9: Institutional Partner & UNESCO China Registry */}
        {activeMainTab === "partners" && (
          <div className="space-y-6">
            <PartnerRegistryView
              partners={partners}
              onPartnersChange={setPartners}
              onEmitPartnerFrame={handleEmitPartnerFrame}
              onTriggerKhandhaIntake={handleTriggerKhandhaIntake}
            />
          </div>
        )}

        {/* MODULE 10: System Resource Allocation Engine */}
        {activeMainTab === "resources" && (
          <div className="space-y-6">
            <ResourceAllocationPanel
              partners={partners}
              bundle={allocationBundle}
              currentStreamRateHz={streamRateHz}
              onBundleChange={setAllocationBundle}
              onApplyStreamRateHz={setStreamRateHz}
              onEmitAllocationFrame={handleEmitAllocationFrame}
            />
          </div>
        )}

        {/* MODULE 11: Mid-Tier Chinese-Thai Bilingual Operator Selection */}
        {activeMainTab === "mid_tier" && (
          <div className="space-y-6">
            <MidTierSelectionPanel
              partners={partners}
              bundle={midTierBundle}
              onBundleChange={setMidTierBundle}
              onEmitOperatorFrame={handleEmitMidTierFrame}
              onTriggerKhandhaIntake={handleTriggerMidTierKhandha}
            />
          </div>
        )}

        {/* MODULE 12: TH-CN Trade Bridge & Simulated Settlement Ledger */}
        {activeMainTab === "trade" && (
          <div className="space-y-6">
            <TradeBridgePanel
              partners={partners}
              operators={midTierBundle.operators}
              allocationBundle={allocationBundle}
              tradeLedger={tradeLedger}
              onTradeLedgerChange={setTradeLedger}
              onEmitTradeFrame={handleEmitTradeFrame}
              onTriggerKhandhaIntake={handleTriggerTradeKhandha}
            />
          </div>
        )}

        {/* MODULE 13: NS-TC-000001 Unified Time Cell Synthesis */}
        {activeMainTab === "time_cell" && (
          <div className="space-y-6">
            <TimeCellSynthesisView
              bundle={timeCellBundle}
              onBundleChange={setTimeCellBundle}
              onEmitTimeCellFrame={handleEmitTimeCellFrame}
              onTriggerKhandhaIntake={handleTriggerTimeCellKhandha}
            />
          </div>
        )}

        {/* MODULE 14: ARAYA Global Account Time Cell */}
        {activeMainTab === "araya" && (
          <div className="space-y-6">
            <ArayaTimeCellView
              onSummaryChange={setArayaSummary}
              onEmitArayaFrame={handleEmitArayaFrame}
              onTriggerKhandhaIntake={handleTriggerArayaKhandha}
            />
          </div>
        )}

        {/* MODULE 15: TGPSC Cell Time Echo */}
        {activeMainTab === "tgpsc" && (
          <div className="space-y-6">
            <TgpscCellTimeEchoView
              onSummaryChange={setTgpscSummary}
              onEmitTgpscFrame={handleEmitTgpscFrame}
              onTriggerKhandhaIntake={handleTriggerTgpscKhandha}
            />
          </div>
        )}

        {/* MODULE 16: G01_NEXT Circadian -> Cardiac Peripheral -> EPDC Fate */}
        {activeMainTab === "g01_next" && (
          <div className="space-y-6">
            <G01NextCircadianView
              onSummaryChange={setG01Summary}
              onEmitG01Frame={handleEmitG01Frame}
              onTriggerKhandhaIntake={handleTriggerG01Khandha}
            />
          </div>
        )}

        {/* MODULE 17: SpectraCrop Search, BDMS/PDPC Guard & GitHub Sync Vault */}
        {activeMainTab === "spectrocrop" && (
          <div className="space-y-6">
            <SpectroCropSyncView
              onSummaryChange={setSpectroCropSummary}
              onEmitSpectroCropFrame={handleEmitSpectroCropFrame}
              onTriggerKhandhaIntake={handleTriggerSpectroCropKhandha}
            />
          </div>
        )}

        {/* MODULE 18: NEBULA_N001 Vesicle Cell Time Echo (KaiABC / GUV) */}
        {activeMainTab === "vesicle" && (
          <div className="space-y-6">
            <VesicleCellTimeEchoView
              onSummaryChange={setVesicleSummary}
              onEmitVesicleFrame={handleEmitVesicleFrame}
              onTriggerKhandhaIntake={handleTriggerVesicleKhandha}
            />
          </div>
        )}

        {/* MODULE 19: NEBULA_N001 Mito-MDP Vesicle Cell Time Echo */}
        {activeMainTab === "mito_mdp" && (
          <div className="space-y-6">
            <MitoMdpVesicleEchoView
              onSummaryChange={setMitoMdpSummary}
              onEmitMitoMdpFrame={handleEmitMitoMdpFrame}
              onTriggerKhandhaIntake={handleTriggerMitoMdpKhandha}
            />
          </div>
        )}

        {/* MODULE 20: NEBULA N-001 Portable Cross-System Breeding Capsule */}
        {activeMainTab === "cross_system" && (
          <div className="space-y-6">
            <CrossSystemBreedingView
              onSummaryChange={setCrossSystemSummary}
              onEmitCrossSystemFrame={handleEmitCrossSystemFrame}
              onTriggerKhandhaIntake={handleTriggerCrossSystemKhandha}
            />
          </div>
        )}

        {/* MODULE 21: NEBULA N-001 Account-Wide Symphony Echo */}
        {activeMainTab === "symphony" && (
          <div className="space-y-6">
            <AccountWideSymphonyEchoView
              onSummaryChange={setSymphonySummary}
              onEmitSymphonyFrame={handleEmitSymphonyFrame}
              onTriggerKhandhaIntake={handleTriggerSymphonyKhandha}
            />
          </div>
        )}

        {/* MODULE 22: N001-MAM-DE-CORE ER-Mito Bioenergetic Contract */}
        {activeMainTab === "mam_de" && (
          <div className="space-y-6">
            <MamDeCoreView
              onSummaryChange={setMamDeSummary}
              onEmitMamDeFrame={handleEmitMamDeFrame}
              onTriggerKhandhaIntake={handleTriggerMamDeKhandha}
            />
          </div>
        )}

        {/* MODULE 23: NEBULA N-001 MDEI / ATP Reserve Central Research Rule */}
        {activeMainTab === "atp_reserve" && (
          <div className="space-y-6">
            <AtpReserveCentralView
              onSummaryChange={setAtpReserveSummary}
              onEmitAtpReserveFrame={handleEmitAtpReserveFrame}
              onTriggerKhandhaIntake={handleTriggerAtpReserveKhandha}
            />
          </div>
        )}

        {/* MODULE 24: MASTER_BOARD=NS-TC-000001 One Digital Time Cell (PULSAR / TZM) */}
        {activeMainTab === "pulsar_cell" && (
          <div className="space-y-6">
            <MasterTimeCellPulsarView
              onSummaryChange={setMasterTimeCellSummary}
              onEmitMasterFrame={handleEmitMasterTimeCellFrame}
              onTriggerKhandhaIntake={handleTriggerMasterTimeCellKhandha}
            />
          </div>
        )}

        {/* MODULE 25: PERSONAL-HISTORY / SHIVA-FAMILY-FORM */}
        {activeMainTab === "personal_shiva" && (
          <div className="space-y-6">
            <PersonalHistoryShivaView
              onSummaryChange={setPersonalHistorySummary}
              onEmitHistoryFrame={handleEmitPersonalHistoryFrame}
              onTriggerKhandhaIntake={handleTriggerPersonalHistoryKhandha}
            />
          </div>
        )}

        {/* MODULE 26: NS-TC-000001 Partial Email Attachment Metadata Manifest */}
        {activeMainTab === "email_manifest" && (
          <div className="space-y-6">
            <EmailAttachmentManifestView
              onSummaryChange={setEmailManifestSummary}
              onEmitManifestFrame={handleEmitEmailManifestFrame}
              onTriggerKhandhaIntake={handleTriggerEmailManifestKhandha}
            />
          </div>
        )}

        {/* MODULE 27: Umbilical Nexus Control Plane & Live Gmail / Mayo Heart TZM */}
        {activeMainTab === "umbilical_nexus" && (
          <div className="space-y-6">
            <UmbilicalNexusView
              onSummaryChange={setUmbilicalNexusSummary}
              onEmitNexusFrame={handleEmitNexusFrame}
              onTriggerKhandhaIntake={handleTriggerNexusKhandha}
            />
          </div>
        )}

        {/* MODULE 28: NS-TC-000001 Global Placenta Control Plane (Interdisciplinary Knowledge Engine) */}
        {activeMainTab === "placenta_knowledge" && (
          <div className="space-y-6">
            <GlobalPlacentaKnowledgeView
              onSummaryChange={setPlacentaKnowledgeSummary}
              onEmitPlacentaFrame={handleEmitPlacentaFrame}
              onTriggerKhandhaIntake={handleTriggerPlacentaKhandha}
            />
          </div>
        )}

        {/* MODULE 29: NS-TC-000001 Immunohematology Reference Engine (ISBT / ABO / Lab QC) */}
        {activeMainTab === "immunohematology" && (
          <div className="space-y-6">
            <ImmunohematologyView
              onSummaryChange={setImmunoSummary}
              onEmitImmunoFrame={handleEmitImmunoFrame}
              onTriggerKhandhaIntake={handleTriggerImmunoKhandha}
            />
          </div>
        )}

        {/* MODULE 30: NS-TC-000001 Blood Circulation Reference Engine (40.1..40.9) */}
        {activeMainTab === "blood_circulation" && (
          <div className="space-y-6">
            <BloodCirculationView
              onSummaryChange={setCirculationSummary}
              onEmitCirculationFrame={handleEmitCirculationFrame}
              onTriggerKhandhaIntake={handleTriggerCirculationKhandha}
            />
          </div>
        )}

        {/* MODULE 31: NS-TC-000001 Umbilical Cord Command Set & Module 41.12 STAT1-Y701 */}
        {activeMainTab === "umbilical_command_set" && (
          <div className="space-y-6">
            <UmbilicalCordCommandSetView
              onSummaryChange={setUmbilicalCommandSummary}
              onEmitCommandFrame={handleEmitUmbilicalCommandFrame}
              onTriggerKhandhaIntake={handleTriggerUmbilicalCommandKhandha}
            />
          </div>
        )}

        {/* MODULE 32: NS-TC-000001 One Unified Master Note (Module 42 Lab + One-Play Music + Ecosystem) */}
        {activeMainTab === "unified_master_note" && (
          <div className="space-y-6">
            <UnifiedMasterNoteView
              onModule42SummaryChange={setModule42Summary}
              onMusicSummaryChange={setMusicSummary}
              onUnifiedSummaryChange={setUnifiedNoteSummary}
              onEmitModule42Frame={handleEmitModule42Frame}
              onEmitMusicFrame={handleEmitMusicFrame}
              onEmitUnifiedFrame={handleEmitUnifiedNoteFrame}
              onTriggerKhandhaIntake={handleTriggerUnifiedKhandha}
            />
          </div>
        )}

        {/* MODULE 33: NS-TC-000001 Weibo Late Snapshot (2026-12-12) & Entropy Boundary */}
        {activeMainTab === "weibo_snapshot" && (
          <div className="space-y-6">
            <WeiboEntropySnapshotView
              onSummaryChange={setWeiboSnapshotSummary}
              onEmitWeiboFrame={handleEmitWeiboFrame}
              onTriggerKhandhaIntake={handleTriggerWeiboKhandha}
            />
          </div>
        )}

        {/* MODULE 34: NS-TC-000001 RUN081 Portable Cell (PARENT=RUN080 | NULL Entropy & PR Draft) */}
        {activeMainTab === "run081_cell" && (
          <div className="space-y-6">
            <Run081PortableCellView
              onSummaryChange={setRun081Summary}
              onEmitRun081Frame={handleEmitRun081Frame}
              onTriggerKhandhaIntake={handleTriggerRun081Khandha}
            />
          </div>
        )}

        {/* MODULE 35: NS-TC-000001 HAGFISH: THE SCB HUNT (RUN083 | WORLD_TIME_HUNT) */}
        {activeMainTab === "hagfish_scb_hunt" && (
          <div className="space-y-6">
            <HagfishScbHuntView
              onSummaryChange={setHagfishScbSummary}
              onEmitHagfishFrame={handleEmitHagfishFrame}
              onTriggerKhandhaIntake={handleTriggerHagfishKhandha}
            />
          </div>
        )}

        {/* MODULE 36: NS-TC-000001 NEBULA ACCOUNT-WIDE MASTER CAPSULE (RUN080..RUN091 | PR #33 DRAFT) */}
        {activeMainTab === "nebula_master_capsule" && (
          <div className="space-y-6">
            <NebulaMasterCapsuleView
              onSummaryChange={setNebulaMasterSummary}
              onEmitNebulaFrame={handleEmitNebulaFrame}
              onTriggerKhandhaIntake={handleTriggerNebulaKhandha}
            />
          </div>
        )}

        {/* MODULE 37: NS-TC-000001 / RUN097-A MEMORY RECONCILIATION ADDENDUM (READ_ONLY | DRAFT_FOR_REVIEW) */}
        {activeMainTab === "run097_memory_reconciliation" && (
          <div className="space-y-6">
            <Run097MemoryReconciliationView
              onSummaryChange={setRun097ASummary}
              onEmitRun097AFrame={handleEmitRun097AFrame}
              onTriggerKhandhaIntake={handleTriggerRun097AKhandha}
            />
          </div>
        )}

        {/* MODULE 38: Synthetic Cellular Lineage, Resistance & Vesicle Snapshot Sim */}
        {activeMainTab === "synthetic_lineage_sim" && (
          <div className="space-y-6">
            <SyntheticLineageSimView
              onSummaryChange={setSyntheticLineageSummary}
              onEmitSyntheticFrame={handleEmitSyntheticFrame}
              onTriggerKhandhaIntake={handleTriggerSyntheticKhandha}
            />
          </div>
        )}

        {/* MODULE 39: TokenSupplyXR — Mint & Burn Governance Engine */}
        {activeMainTab === "token_supply_xr" && (
          <div className="space-y-6">
            <TokenSupplyXrView
              onSummaryChange={setTokenSupplyXrSummary}
              onEmitXrFrame={handleEmitXrFrame}
              onTriggerKhandhaIntake={handleTriggerXrKhandha}
            />
          </div>
        )}

        {/* MODULE 40: Cellular Energy Sensing, Adaptation, Protection & Cell Death Engine */}
        {activeMainTab === "cellular_energy_stress" && (
          <div className="space-y-6">
            <CellularEnergyStressView
              onSummaryChange={setCellularEnergySummary}
              onEmitCellularEnergyFrame={handleEmitCellularEnergyFrame}
              onTriggerKhandhaIntake={handleTriggerCellularEnergyKhandha}
            />
          </div>
        )}

        {/* MODULE 41: Entity Relationship & Verification Graph (A4M / EWBG / STELLA / NIVF) */}
        {activeMainTab === "entity_graph_ewbg" && (
          <div className="space-y-6">
            <EntityRelationshipGraphView
              onSummaryChange={setEntityGraphSummary}
              onEmitEntityGraphFrame={handleEmitEntityGraphFrame}
              onTriggerKhandhaIntake={handleTriggerEntityGraphKhandha}
            />
          </div>
        )}

        {/* MODULE 42: Biophilia NLS Spectral & Phase-Inversion Simulator */}
        {activeMainTab === "biophilia_nls_sim" && (
          <div className="space-y-6">
            <BiophiliaNlsView
              onSummaryChange={setBiophiliaSummary}
              onEmitBiophiliaFrame={handleEmitBiophiliaFrame}
              onTriggerKhandhaIntake={handleTriggerBiophiliaKhandha}
            />
          </div>
        )}

        {/* MODULE 43: ISHA Biophilia 5-Stage System Circuit Simulation */}
        {activeMainTab === "isha_system_circuit" && (
          <div className="space-y-6">
            <IshaSystemCircuitView
              onSummaryChange={setIshaCircuitSummary}
              onEmitCircuitFrame={handleEmitCircuitFrame}
              onTriggerKhandhaIntake={handleTriggerCircuitKhandha}
            />
          </div>
        )}

        {/* MODULE 44: STELLA Relationship Research System (AArch64 Emulator) */}
        {activeMainTab === "stella_aarch64_engine" && (
          <div className="space-y-6">
            <StellaAarch64View
              onSummaryChange={setStellaAsmSummary}
              onEmitStellaAsmFrame={handleEmitStellaAsmFrame}
              onTriggerKhandhaIntake={handleTriggerStellaAsmKhandha}
            />
          </div>
        )}

        {/* MODULE 45: Unified System Circuit Bus (M40-M44 & CORE S.E.33/Khandha) */}
        {activeMainTab === "system_circuit_bus" && (
          <div className="space-y-6">
            <SystemCircuitBusView
              onSummaryChange={setCircuitBusSummary}
              onEmitCircuitBusFrame={handleEmitCircuitBusFrame}
              onTriggerKhandhaIntake={handleTriggerCircuitBusKhandha}
              onNavigateTab={(tab) => setActiveMainTab(tab)}
            />
          </div>
        )}

        {/* MODULE 46: Closed-Loop Self-Improvement Circuit */}
        {activeMainTab === "self_improvement_loop" && (
          <div className="space-y-6">
            <SelfImprovementLoopView
              onSummaryChange={setEvolutionSummary}
              onEmitEvolutionFrame={handleEmitEvolutionFrame}
              onTriggerKhandhaIntake={handleTriggerEvolutionKhandha}
              onNavigateTab={(tab) => setActiveMainTab(tab)}
            />
          </div>
        )}

        {/* MODULE 47: STELLA Self-Discovery Engine (AArch64 Static Registry) */}
        {activeMainTab === "stella_self_discovery" && (
          <div className="space-y-6">
            <StellaSelfDiscoveryView
              onSummaryChange={setDiscoverySummary}
              onEmitDiscoveryFrame={handleEmitDiscoveryFrame}
              onTriggerKhandhaIntake={handleTriggerDiscoveryKhandha}
              onNavigateTab={(tab) => setActiveMainTab(tab)}
            />
          </div>
        )}

        {/* MODULE 48: External System Circuit Gateway (Airlock) */}
        {activeMainTab === "external_system_circuit" && (
          <div className="space-y-6">
            <ExternalSystemCircuitView
              onSummaryChange={setExternalCircuitSummary}
              onEmitExternalFrame={handleEmitExternalFrame}
              onTriggerKhandhaIntake={handleTriggerExternalKhandha}
              onNavigateTab={(tab) => setActiveMainTab(tab)}
            />
          </div>
        )}

        {/* MODULE 49: Live Signal Export Transmitter (Local BroadcastChannel + S.E.33 Ring Buffer + JSONL) */}
        {activeMainTab === "signal_export_transmitter" && (
          <div className="space-y-6">
            <SignalExportTransmitterView
              onSummaryChange={setSignalTxSummary}
              onEmitSignalFrame={handleEmitSignalFrame}
              onTriggerKhandhaIntake={handleTriggerSignalTxKhandha}
              onTriggerMasterExport={handleGlobalConsolidatedExport}
            />
          </div>
        )}

        {/* MODULE 50: Live Inbound External Bridge (NOAA SWPC, Open-Meteo, USGS, Gmail OAuth, File, Custom HTTPS) */}
        {activeMainTab === "inbound_external_bridge" && (
          <div className="space-y-6">
            <InboundExternalBridgeView
              onSummaryChange={setInboundBridgeSummary}
              onEmitInboundFrame={handleEmitInboundFrame}
              onTriggerKhandhaIntake={handleTriggerInboundKhandha}
              onTriggerMasterExport={handleGlobalConsolidatedExport}
            />
          </div>
        )}

        {/* MODULE 51: Unified All-Port Circuit Patchbay (All 15 RX / Core / Bus / TX / Airlock ports on one page) */}
        {activeMainTab === "unified_all_port_circuit" && (
          <div className="space-y-6">
            <UnifiedAllPortCircuitView
              frameCount={frames.length}
              onSummaryChange={setAllPortSummary}
              onEmitFrame={handleEmitAllPortFrame}
              onTriggerKhandhaIntake={handleTriggerAllPortKhandha}
              onTriggerMasterExport={handleGlobalConsolidatedExport}
              onNavigateTab={(tab) => setActiveMainTab(tab)}
            />
          </div>
        )}

        {/* MODULE 52: NEBULA-STELLA Unified Core (AArch64 Assembly Emulator) */}
        {activeMainTab === "nebula_unified_core" && (
          <div className="space-y-6">
            <NebulaUnifiedCoreView
              onSummaryChange={setNebulaCoreSummary}
              onEmitFrame={handleEmitNebulaCoreFrame}
              onTriggerKhandhaIntake={handleTriggerNebulaCoreKhandha}
              onTriggerMasterExport={handleGlobalConsolidatedExport}
            />
          </div>
        )}

        {/* MODULE 53: NEBULA Approval Flowchart Orchestrator (A..I -> J{OWNER APPROVAL} -> K->M->A | L HOLD) */}
        {activeMainTab === "nebula_approval_flow" && (
          <div className="space-y-6">
            <NebulaApprovalFlowView
              onSummaryChange={setNebulaFlowSummary}
              onEmitFrame={handleEmitNebulaFlowFrame}
              onTriggerKhandhaIntake={handleTriggerNebulaFlowKhandha}
              onTriggerMasterExport={handleGlobalConsolidatedExport}
              onNavigateTab={(tab) => setActiveMainTab(tab)}
            />
          </div>
        )}

        {/* MODULE 54: Live Geolocation Access on App Entry (Google Maps Platform + Browser Geolocation API) */}
        {activeMainTab === "live_geolocation" && (
          <div className="space-y-6">
            <LiveGeolocationView
              status={geoStatus}
              permissionState={geoPermission}
              errorMessage={geoErrorMsg}
              fixes={geoFixes}
              weather={geoWeather}
              ledger={geoLedger}
              isWatching={geoWatching}
              highAccuracy={geoHighAccuracy}
              weatherLoading={geoWeatherLoading}
              onToggleHighAccuracy={setGeoHighAccuracy}
              onRequestLocation={() => void handleRequestCurrentLocation(false)}
              onToggleWatch={handleToggleGeoWatch}
              onFetchWeather={() => void handleFetchLocalWeather()}
              onEmitFrame={handleEmitGeoFrame}
              onTriggerKhandhaIntake={handleTriggerGeoKhandha}
              onTriggerMasterExport={handleGlobalConsolidatedExport}
              onClearHistory={handleClearGeoHistory}
            />
          </div>
        )}

        {/* MODULE 55: Background Runtime Circuit (Web Worker + Service Worker + Offline Queue + Cross-Tab Bus + Wake Lock) */}
        {activeMainTab === "background_runtime_circuit" && (
          <div className="space-y-6">
            <BackgroundRuntimeCircuitView
              snapshot={bgSnap}
              capabilities={bgCapabilities}
              jobs={bgJobs}
              ledger={bgLedger}
              streamFrameCount={frames.length}
              isStreamOnline={isStreaming}
              hasGeoFix={geoFixes.length > 0}
              onStartWorker={() => handleStartBgWorker()}
              onPauseWorker={handlePauseBgWorker}
              onTickNow={handleTickNowBgWorker}
              onChangeInterval={handleChangeBgInterval}
              onRegisterSw={() => void handleRegisterBgSw(false)}
              onPingSw={handlePingBgSw}
              onToggleWakeLock={() => void handleToggleWakeLock()}
              onEnqueueJob={handleEnqueueBgJob}
              onFlushQueue={handleFlushBgQueue}
              onClearCompletedJobs={handleClearCompletedBgJobs}
              onEmitFrame={handleEmitBgFrame}
              onTriggerKhandhaIntake={handleTriggerBgKhandha}
              onTriggerMasterExport={handleGlobalConsolidatedExport}
            />
          </div>
        )}

        {/* MODULE 56: Live Compass Circuit on App Entry (DeviceOrientation + webkitCompassHeading + GPS Course) */}
        {activeMainTab === "live_compass_circuit" && (
          <div className="space-y-6">
            <LiveCompassCircuitView
              status={cmpStatus}
              reading={cmpReading}
              history={cmpHistory}
              ledger={cmpLedger}
              isListening={cmpListening}
              smoothingEnabled={cmpSmoothing}
              gpsHeadingDeg={latestGpsHeading}
              gpsLat={geoFixes[0]?.lat ?? null}
              gpsLng={geoFixes[0]?.lng ?? null}
              bgWorkerTicks={bgSnap.workerTicks}
              errorMessage={cmpErrorMsg}
              onEnableCompass={() => void handleEnableCompass(false)}
              onPauseCompass={handlePauseCompass}
              onToggleSmoothing={setCmpSmoothing}
              onEmitFrame={handleEmitCompassFrame}
              onTriggerKhandhaIntake={handleTriggerCompassKhandha}
              onTriggerMasterExport={handleGlobalConsolidatedExport}
              onClearHistory={handleClearCompassHistory}
            />
          </div>
        )}

        {/* MODULE 57: NEBULA Safe Sandbox Lab (Virtual FS + JSONL Event Log + SHA-256) */}
        {activeMainTab === "nebula_safe_lab" && (
          <div className="space-y-6">
            <NebulaSafeLabView
              onSummaryChange={setNebulaLabSummary}
              onEmitFrame={handleEmitNebulaLabFrame}
              onTriggerKhandhaIntake={handleTriggerNebulaLabKhandha}
              onTriggerMasterExport={handleGlobalConsolidatedExport}
            />
          </div>
        )}

        {/* MODULE 58: NEBULA Defensive Artifact Factory (MC-001..MC-012) */}
        {activeMainTab === "nebula_artifact_factory" && (
          <div className="space-y-6">
            <NebulaArtifactFactoryView
              onSummaryChange={setNebulaFactorySummary}
              onEmitFrame={handleEmitNebulaFactoryFrame}
              onTriggerKhandhaIntake={handleTriggerNebulaFactoryKhandha}
              onTriggerMasterExport={handleGlobalConsolidatedExport}
            />
          </div>
        )}

        {/* MODULE 59: Bioenergetics 3-Layer Simulation (ETC -> Hodgkin-Huxley -> Cross-Bridge) */}
        {activeMainTab === "bioenergetics_layers" && (
          <div className="space-y-6">
            <BioenergeticsLayersView
              onSummaryChange={setBioenergeticsSummary}
              onEmitFrame={handleEmitBioenergeticsFrame}
              onTriggerKhandhaIntake={handleTriggerBioenergeticsKhandha}
              onTriggerMasterExport={handleGlobalConsolidatedExport}
            />
          </div>
        )}

        {/* MODULE 60: Integrated Closed-Loop Circuit (Abstract Numeric Efficiency Traits) */}
        {activeMainTab === "integrated_bio_circuit" && (
          <div className="space-y-6">
            <IntegratedBioCircuitView
              onSummaryChange={setIcbSummary}
              onEmitFrame={handleEmitIcbFrame}
              onTriggerKhandhaIntake={handleTriggerIcbKhandha}
              onTriggerMasterExport={handleGlobalConsolidatedExport}
            />
          </div>
        )}

        {/* MODULE 61: Fail-Closed Hazard Sentinel (SIM_ONLY) */}
        {activeMainTab === "hazard_sentinel" && (
          <div className="space-y-6">
            <HazardSentinelView
              onSummaryChange={setHazardSummary}
              onEmitFrame={handleEmitHazardFrame}
              onTriggerKhandhaIntake={handleTriggerHazardKhandha}
              onTriggerMasterExport={handleGlobalConsolidatedExport}
            />
          </div>
        )}

        {/* MODULE 8: Atmospheric Argon Arc Plasma (Field Reversal & Negative Joule Heating) */}
        {activeMainTab === "plasma" && (
          <div className="space-y-6">
            <PlasmaArcSimulationView />
          </div>
        )}
      </main>

      {/* AI Diagnostic Modal */}
      <AiAnalyzerModal
        frame={aiTargetFrame}
        isOpen={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
      />

      {/* Footer */}
      <footer className="bg-slate-950 border-t border-slate-800/80 py-4 text-center font-mono text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-wrap items-center justify-between gap-2">
          <span>Ekadonis S.E.33 Protocol Inspector & Ecosystem Engine</span>
          <span>Magic Byte: 0x33 | Checksum: 64-Bit FNV-1a | Resonant E = h · f</span>
        </div>
      </footer>
    </div>
  );
}
