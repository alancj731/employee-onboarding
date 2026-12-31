/** Turns the plain descriptions in tables.mjs into Dataverse Web API requests. */
import { CHOICES, valueOf } from "./tables.mjs";

const TYPE = "Microsoft.Dynamics.CRM";
const ENGLISH = 1033;

const label = (text) => ({
  "@odata.type": `${TYPE}.Label`,
  LocalizedLabels: [{ "@odata.type": `${TYPE}.LocalizedLabel`, Label: text, LanguageCode: ENGLISH }],
});
const optional = { Value: "None" };

export const choiceBody = (name) => ({
  "@odata.type": `${TYPE}.OptionSetMetadata`,
  Name: name,
  DisplayName: label(CHOICES[name].label),
  IsGlobal: true,
  OptionSetType: "Picklist",
  Options: CHOICES[name].options.map((option) => ({ Value: option.value, Label: label(option.label) })),
});

export const tableBody = (table) => ({
  "@odata.type": `${TYPE}.EntityMetadata`,
  SchemaName: table.name,
  DisplayName: label(table.label),
  DisplayCollectionName: label(table.plural),
  OwnershipType: "UserOwned",
  IsActivity: false,
  HasActivities: false,
  HasNotes: false,
  Attributes: [
    {
      "@odata.type": `${TYPE}.StringAttributeMetadata`,
      SchemaName: table.primary.name,
      DisplayName: label(table.primary.label),
      IsPrimaryName: true,
      RequiredLevel: { Value: "ApplicationRequired" },
      MaxLength: 200,
      FormatName: { Value: "Text" },
    },
  ],
});

const COLUMN_TYPES = {
  text: (column) => ({ kind: "String", MaxLength: column.max, FormatName: { Value: "Text" } }),
  email: (column) => ({ kind: "String", MaxLength: column.max, FormatName: { Value: "Email" } }),
  memo: (column) => ({ kind: "Memo", MaxLength: column.max, Format: "TextArea" }),
  number: (column) => ({ kind: "Integer", MinValue: column.min, MaxValue: column.max, Format: "None" }),
  date: () => ({ kind: "DateTime", Format: "DateOnly", DateTimeBehavior: { Value: "DateOnly" } }),
  file: () => ({ kind: "File", MaxSizeInKB: 4096 }),
  choice: (column, choiceIds) => ({
    kind: "Picklist",
    "GlobalOptionSet@odata.bind": `/GlobalOptionSetDefinitions(${choiceIds[column.set]})`,
    ...(column.initial ? { DefaultFormValue: valueOf(column.set, column.initial) } : {}),
  }),
};

export function columnBody(column, choiceIds) {
  const { kind, ...details } = COLUMN_TYPES[column.type](column, choiceIds);
  return {
    "@odata.type": `${TYPE}.${kind}AttributeMetadata`,
    SchemaName: column.name,
    DisplayName: label(column.label),
    RequiredLevel: optional,
    ...details,
  };
}

export const relationshipBody = (relationship) => ({
  "@odata.type": `${TYPE}.OneToManyRelationshipMetadata`,
  SchemaName: relationship.name,
  ReferencedEntity: relationship.from,
  ReferencingEntity: relationship.to,
  CascadeConfiguration: {
    Assign: "NoCascade",
    Delete: "Cascade",
    Merge: "NoCascade",
    Reparent: "NoCascade",
    Share: "NoCascade",
    Unshare: "NoCascade",
  },
  Lookup: {
    "@odata.type": `${TYPE}.LookupAttributeMetadata`,
    SchemaName: relationship.lookup.name,
    DisplayName: label(relationship.lookup.label),
    RequiredLevel: optional,
  },
});
