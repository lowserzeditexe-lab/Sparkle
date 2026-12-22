// Run with Node and resedit 2.0.3 before adding the SFX configuration and archive.
import { NtExecutable, NtExecutableResource, Resource } from "resedit";
import fs from "node:fs";
const [pkgPath, source, output, kind] = process.argv.slice(2);
if (!["app","installer"].includes(kind) || source === output) throw Error("Expected package.json, input PE, new output PE, app or installer");
const { productName, version } = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
const pe = NtExecutable.from(fs.readFileSync(source));
const resources = NtExecutableResource.from(pe);
const versions = Resource.VersionInfo.fromEntries(resources.entries);
if (!versions.length || !productName) throw Error("Missing version metadata");
for (const info of versions) {
  for (const locale of info.getAllLanguagesForStringValues()) {
    info.setFileVersion(version, locale.lang);
    info.setProductVersion(version, locale.lang);
    info.setStringValues(locale, {
      CompanyName: productName,
      FileDescription: productName,
      InternalName: productName,
      ProductName: productName,
      OriginalFilename: kind === "app" ? "Sparkle.exe" : "Sparkle - Installer.exe",
      FileVersion: version,
      ProductVersion: version
    });
  }
  info.outputToResourceEntries(resources.entries);
}
resources.outputResource(pe);
fs.writeFileSync(output, Buffer.from(pe.generate()));
