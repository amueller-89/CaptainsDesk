# Captain’s Desk roadmap

## Next up

1. **Import the full wiki export.** Once the export is available, build a repeatable importer for products, recipes, byproducts and machine tiers. Keep source links and stable IDs so saved plans still open. Compare rates against the 119 hand-entered recipes and flag differences before replacing sample data.
2. **Fill in Power and Workers.** Use the imported machine data to replace the footer placeholders. Check how partial loads affect each total. Flag missing values so an incomplete plan never looks free to run.
3. **Verify machine geometry.** Replace estimated footprints with measured dimensions and mark input and output ports where known. Check rotation and clearance on Steelworks and Assembly hub.

## From layout to blueprint

Start with a buildings-only import string that preserves positions and rotations. Check the decoded layout, then confirm placement in Sandbox. Add belts and pipes once the ports are reliable. Test sustained throughput in-game separately from import success.

## Ideas to try

- **Trace a bottleneck.** Click a missed target to find the limiting recipe and see how many more machines it needs.
- **Compare alternatives.** Swap a recipe or tier and preview the change in imports, power, workers and building count.
- **Plan transport.** Show how many belts or pipes a shared flow needs at the selected tier.
- **Pin machine groups.** Keep hand-placed rows in place when arranging the rest of the factory.
