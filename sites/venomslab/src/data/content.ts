import type { ImageMetadata } from 'astro';
import type { RemoteImage } from '@andrew/ui/types';
import { image as resolveAsset } from './images';
import { COPY, homeUrl, url } from './site';
import labConfigRaw from './lab-config.json';
import experimentsRaw from './experiments.json';
import specimensRaw from './specimens.json';
import theoriesRaw from './theories.json';
import observationsRaw from './observations.json';

export type PublishedStatus = 'published' | 'draft';

export type AvailabilityStatus =
  | 'in progress'
  | 'AVAILABLE FOR ACQUISITION'
  | 'PRIVATE COLLECTION'
  | 'RESERVED'
  | 'ARCHIVED'
  | 'NOT AVAILABLE';

export interface LabConfig {
  id: string;
  intro_door: boolean;
  featuredExperimentId: string;
  systemStatus: string;
  researchStatus: string;
}

export interface ExperimentRecord {
  id: string;
  experimentalId: string;
  title: string;
  publishedStatus: PublishedStatus;
  temp: boolean;
  status: string;
  image: ImageMetadata | RemoteImage;
  detailImage?: ImageMetadata | RemoteImage;
  alt: string;
  classification?: string;
  medium?: string;
  materials?: string;
  dimensions?: string;
  dateOfCreation?: string;
  hypothesis?: string;
  initialObservations?: string;
  methodology?: string;
  processDocumentation?: string;
  artisticInterpretation?: string;
  associatedTheoryIds: string[];
  relatedNoteIds: string[];
  availabilityStatus: AvailabilityStatus;
  acquisitionNote: string;
}

export interface SpecimenRecord {
  id: string;
  code: string;
  title: string;
  publishedStatus: PublishedStatus;
  temp: boolean;
  image: ImageMetadata | RemoteImage;
  alt: string;
  experimentId?: string;
  availabilityStatus: AvailabilityStatus;
  acquisitionNote: string;
  editionNote?: string;
}

export interface TheoryRecord {
  id: string;
  code: string;
  title: string;
  publishedStatus: PublishedStatus;
  temp: boolean;
  classification?: string;
  status: string;
  abstract?: string;
  hypothesis?: string;
  observations?: string;
  analysis?: string;
  conclusion?: string;
  references: string[];
  associatedExperimentIds: string[];
  relatedNoteIds: string[];
}

export interface ObservationRecord {
  id: string;
  code: string;
  title: string;
  publishedStatus: PublishedStatus;
  temp: boolean;
  status: string;
  timestampLabel: string;
  image: ImageMetadata | RemoteImage;
  alt: string;
  note?: string;
  handwrittenAnnotation?: string;
  relatedExperimentIds: string[];
  relatedTheoryIds: string[];
}

function mustImage(value: string, where: string): ImageMetadata | RemoteImage {
  const resolved = resolveAsset(value, where);
  if (!resolved) {
    throw new Error(`Missing image asset "${value}" in ${where}`);
  }
  return resolved;
}

export function getLabConfig(): LabConfig {
  const cfg = (labConfigRaw as LabConfig[])[0];
  return (
    cfg ?? {
      id: 'default',
      intro_door: true,
      featuredExperimentId: 'exp-001',
      systemStatus: 'ACTIVE',
      researchStatus: 'ONGOING',
    }
  );
}

export function getExperiments(): ExperimentRecord[] {
  return (experimentsRaw as Array<Record<string, unknown>>)
    .filter((entry) => entry.publishedStatus !== 'draft')
    .map((entry) => ({
      id: String(entry.id),
      experimentalId: String(entry.experimentalId),
      title: String(entry.title),
      publishedStatus: (entry.publishedStatus as PublishedStatus) ?? 'published',
      temp: Boolean(entry.temp),
      status: String(entry.status || 'in progress'),
      image: mustImage(String(entry.image), `experiments/${entry.id}`),
      detailImage: entry.detailImage
        ? resolveAsset(String(entry.detailImage), `experiments/${entry.id}.detailImage`)
        : undefined,
      alt: String(entry.alt || entry.title),
      classification: (entry.classification as string) || undefined,
      medium: (entry.medium as string) || undefined,
      materials: (entry.materials as string) || undefined,
      dimensions: (entry.dimensions as string) || undefined,
      dateOfCreation: (entry.dateOfCreation as string) || undefined,
      hypothesis: (entry.hypothesis as string) || undefined,
      initialObservations: (entry.initialObservations as string) || undefined,
      methodology: (entry.methodology as string) || undefined,
      processDocumentation: (entry.processDocumentation as string) || undefined,
      artisticInterpretation: (entry.artisticInterpretation as string) || undefined,
      associatedTheoryIds: Array.isArray(entry.associatedTheoryIds)
        ? entry.associatedTheoryIds.map(String)
        : [],
      relatedNoteIds: Array.isArray(entry.relatedNoteIds)
        ? entry.relatedNoteIds.map(String)
        : [],
      availabilityStatus: (entry.availabilityStatus as AvailabilityStatus) ?? 'in progress',
      acquisitionNote: String(entry.acquisitionNote || 'Limited print — details on request'),
    }));
}

export function getExperimentById(id: string): ExperimentRecord | undefined {
  return getExperiments().find((e) => e.id === id);
}

export function getSpecimens(): SpecimenRecord[] {
  return (specimensRaw as Array<Record<string, unknown>>)
    .filter((entry) => entry.publishedStatus !== 'draft')
    .map((entry) => ({
      id: String(entry.id),
      code: String(entry.code),
      title: String(entry.title),
      publishedStatus: (entry.publishedStatus as PublishedStatus) ?? 'published',
      temp: Boolean(entry.temp),
      image: mustImage(String(entry.image), `specimens/${entry.id}`),
      alt: String(entry.alt || entry.title),
      experimentId: (entry.experimentId as string) || undefined,
      availabilityStatus: (entry.availabilityStatus as AvailabilityStatus) ?? 'in progress',
      acquisitionNote: String(entry.acquisitionNote || 'Limited print — details on request'),
      editionNote: (entry.editionNote as string) || undefined,
    }));
}

export function getSpecimenById(id: string): SpecimenRecord | undefined {
  return getSpecimens().find((s) => s.id === id);
}

export function getTheories(): TheoryRecord[] {
  return (theoriesRaw as Array<Record<string, unknown>>)
    .filter((entry) => entry.publishedStatus !== 'draft')
    .map((entry) => ({
      id: String(entry.id),
      code: String(entry.code),
      title: String(entry.title),
      publishedStatus: (entry.publishedStatus as PublishedStatus) ?? 'published',
      temp: Boolean(entry.temp),
      classification: (entry.classification as string) || undefined,
      status: String(entry.status || 'in progress'),
      abstract: (entry.abstract as string) || undefined,
      hypothesis: (entry.hypothesis as string) || undefined,
      observations: (entry.observations as string) || undefined,
      analysis: (entry.analysis as string) || undefined,
      conclusion: (entry.conclusion as string) || undefined,
      references: Array.isArray(entry.references) ? entry.references.map(String) : [],
      associatedExperimentIds: Array.isArray(entry.associatedExperimentIds)
        ? entry.associatedExperimentIds.map(String)
        : [],
      relatedNoteIds: Array.isArray(entry.relatedNoteIds)
        ? entry.relatedNoteIds.map(String)
        : [],
    }));
}

export function getTheoryById(id: string): TheoryRecord | undefined {
  return getTheories().find((t) => t.id === id);
}

export function getObservations(): ObservationRecord[] {
  return (observationsRaw as Array<Record<string, unknown>>)
    .filter((entry) => entry.publishedStatus !== 'draft')
    .map((entry) => ({
      id: String(entry.id),
      code: String(entry.code),
      title: String(entry.title),
      publishedStatus: (entry.publishedStatus as PublishedStatus) ?? 'published',
      temp: Boolean(entry.temp),
      status: String(entry.status || 'in progress'),
      timestampLabel: String(entry.timestampLabel || 'TIMESTAMP PENDING'),
      image: mustImage(String(entry.image), `observations/${entry.id}`),
      alt: String(entry.alt || entry.title),
      note: (entry.note as string) || undefined,
      handwrittenAnnotation: (entry.handwrittenAnnotation as string) || undefined,
      relatedExperimentIds: Array.isArray(entry.relatedExperimentIds)
        ? entry.relatedExperimentIds.map(String)
        : [],
      relatedTheoryIds: Array.isArray(entry.relatedTheoryIds)
        ? entry.relatedTheoryIds.map(String)
        : [],
    }));
}

export function getObservationById(id: string): ObservationRecord | undefined {
  return getObservations().find((obs) => obs.id === id);
}

export function getTerminalPayload() {
  const experiments = getExperiments();
  const theories = getTheories();
  const observations = getObservations();
  const specimens = getSpecimens();
  const primaryTheory = theories[0];
  const theoryRoute = primaryTheory ? url(`/venom-theory/${primaryTheory.id}/`) : url('/venom-theory/');

  return {
    payload: {
      homeUrl,
      researchLogUrl: url('/the-subject/'),
      archiveUrl: url('/archive/'),
      acquisitionsUrl: url('/acquisitions/'),
      labNotesUrl: url('/lab-notes/'),
      theoryRoute,
      experiments: experiments.map((exp) => ({
        id: exp.id,
        code: exp.experimentalId,
        title: exp.title,
        status: exp.status,
        classification: exp.classification ?? '',
        temp: exp.temp,
        href: url(`/experiments/${exp.id}/`),
      })),
      theories: theories.map((t) => ({
        id: t.id,
        code: t.code,
        title: t.title,
        status: t.status,
        classification: t.classification ?? '',
        temp: t.temp,
        href: url(`/venom-theory/${t.id}/`),
      })),
      observations: observations.map((obs) => ({
        id: obs.id,
        code: obs.code,
        title: obs.title,
        status: obs.status,
        timestampLabel: obs.timestampLabel,
        entryStatus: COPY.observations.entryStatus,
        temp: obs.temp,
        href: url(`/lab-notes/${obs.id}/`),
      })),
      specimens: specimens.map((spec) => ({
        id: spec.id,
        code: spec.code,
        title: spec.title,
        status: spec.availabilityStatus,
        temp: spec.temp,
        href: url(`/acquisitions/${spec.id}/`),
      })),
      subject: {
        heading: COPY.researchLog.subjectHeading,
        intro: COPY.researchLog.subjectIntro,
        labParagraph: COPY.researchLog.labParagraph,
      },
    },
    commandButtons: [
      { cmd: 'HELP', hint: 'List commands' },
      { cmd: 'LIST EXPERIMENTS', hint: `${experiments.length} staged` },
      { cmd: 'OPEN THEORY_001', hint: 'Open theory doc' },
      { cmd: 'VIEW LAB_NOTES', hint: `${observations.length} notes` },
      { cmd: 'OPEN ARCHIVE', hint: 'Search index' },
      { cmd: 'OPEN ACQUISITIONS', hint: `${specimens.length} specimens` },
      { cmd: 'SEARCH ARCHIVE', hint: 'Query records' },
      { cmd: 'IDENTIFY SUBJECT', hint: 'Subject VENOM' },
      { cmd: 'ENTER THE LAB', hint: 'Return to /' },
      { cmd: 'REPLAY INTRO', hint: 'Restart boot' },
    ],
  };
}

