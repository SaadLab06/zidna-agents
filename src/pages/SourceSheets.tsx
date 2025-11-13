import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, RefreshCw, MoreVertical } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import type { Tables } from "@/integrations/supabase/types";

type SourceSheet = Tables<"sources_sheets">;

const SourceSheets = () => {
  const [sheets, setSheets] = useState<SourceSheet[]>([]);
  const [selectedSheets, setSelectedSheets] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [newSheet, setNewSheet] = useState({
    storeName: "",
    sheetName: "",
    sheetUrl: "",
    status: "Active" as "Active" | "Non-active",
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  useEffect(() => {
    fetchSheets();
    
    const channel = supabase
      .channel('sources-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sources_sheets' }, () => {
        fetchSheets();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchSheets = async () => {
    try {
      const { data, error } = await supabase
        .from("sources_sheets")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setSheets(data || []);
    } catch (error) {
      toast.error("Failed to fetch source sheets");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateSheet = async () => {
    if (!newSheet.storeName || !newSheet.sheetName || !newSheet.sheetUrl) {
      toast.error("Please fill all required fields");
      return;
    }

    try {
      const { error } = await supabase.from("sources_sheets").insert({
        store_name: newSheet.storeName,
        sheet_name: newSheet.sheetName,
        sheet_url: newSheet.sheetUrl,
        status: newSheet.status,
      });

      if (error) throw error;
      
      toast.success("Source sheet created successfully");
      setCreateDialogOpen(false);
      setNewSheet({ storeName: "", sheetName: "", sheetUrl: "", status: "Active" });
    } catch (error) {
      toast.error("Failed to create source sheet");
    }
  };

  const handleDeleteSheets = async () => {
    try {
      const { error } = await supabase
        .from("sources_sheets")
        .delete()
        .in("source_id", selectedSheets);

      if (error) throw error;
      
      toast.success(`Deleted ${selectedSheets.length} sheet(s)`);
      setSelectedSheets([]);
      setDeleteDialogOpen(false);
    } catch (error) {
      toast.error("Failed to delete sheets");
    }
  };

  const toggleSheetStatus = async (sheet: SourceSheet) => {
    const newStatus = sheet.status === "Active" ? "Non-active" : "Active";
    
    const { error } = await supabase
      .from("sources_sheets")
      .update({ status: newStatus })
      .eq("source_id", sheet.source_id);

    if (error) {
      toast.error("Failed to update status");
    } else {
      toast.success(`Status updated to ${newStatus}`);
    }
  };

  const toggleSelection = (id: string) => {
    setSelectedSheets(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const handleBulkStatusUpdate = async (status: "Active" | "Non-active") => {
    try {
      const { error } = await supabase
        .from("sources_sheets")
        .update({ status })
        .in("source_id", selectedSheets);

      if (error) throw error;
      
      toast.success(`Updated ${selectedSheets.length} sheet(s) to ${status}`);
      setSelectedSheets([]);
    } catch (error) {
      toast.error("Failed to update sheets");
    }
  };

  if (loading) {
    return <div>Loading...</div>;
  }

  // Pagination logic
  const totalPages = Math.ceil(sheets.length / rowsPerPage);
  const startIndex = (currentPage - 1) * rowsPerPage;
  const endIndex = startIndex + rowsPerPage;
  const paginatedSheets = sheets.slice(startIndex, endIndex);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Source Sheets</h1>
          <p className="text-muted-foreground">Manage your source data sheets</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={fetchSheets}
            disabled={loading}
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
          {selectedSheets.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline">
                  <MoreVertical className="mr-2 h-4 w-4" />
                  Bulk Actions ({selectedSheets.length})
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => handleBulkStatusUpdate("Active")}>
                  Activate All
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleBulkStatusUpdate("Non-active")}>
                  Deactivate All
                </DropdownMenuItem>
                <DropdownMenuItem 
                  onClick={() => setDeleteDialogOpen(true)}
                  className="text-destructive"
                >
                  Delete All
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Add Sheet
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add New Source Sheet</DialogTitle>
                <DialogDescription>
                  Add a new source sheet to the system
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="store-name">Store Name</Label>
                  <Input
                    id="store-name"
                    value={newSheet.storeName}
                    onChange={(e) => setNewSheet({ ...newSheet, storeName: e.target.value })}
                    placeholder="Enter store name"
                  />
                </div>
                <div>
                  <Label htmlFor="sheet-name">Sheet Name</Label>
                  <Input
                    id="sheet-name"
                    value={newSheet.sheetName}
                    onChange={(e) => setNewSheet({ ...newSheet, sheetName: e.target.value })}
                    placeholder="Enter sheet name"
                  />
                </div>
                <div>
                  <Label htmlFor="sheet-url">Sheet URL</Label>
                  <Input
                    id="sheet-url"
                    value={newSheet.sheetUrl}
                    onChange={(e) => setNewSheet({ ...newSheet, sheetUrl: e.target.value })}
                    placeholder="https://docs.google.com/spreadsheets/..."
                  />
                </div>
                <div>
                  <Label htmlFor="status">Status</Label>
                  <select
                    id="status"
                    value={newSheet.status}
                    onChange={(e) => setNewSheet({ ...newSheet, status: e.target.value as "Active" | "Non-active" })}
                    className="w-full rounded-md border border-input bg-background px-3 py-2"
                  >
                    <option value="Active">Active</option>
                    <option value="Non-active">Non-active</option>
                  </select>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setCreateDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleCreateSheet}>Create</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>All Source Sheets</CardTitle>
              <CardDescription>View and manage all source sheets</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Label htmlFor="rows-per-page-sheets" className="text-sm">Rows per page:</Label>
              <Select
                value={rowsPerPage.toString()}
                onValueChange={(value) => {
                  setRowsPerPage(Number(value));
                  setCurrentPage(1);
                }}
              >
                <SelectTrigger id="rows-per-page-sheets" className="w-20">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="5">5</SelectItem>
                  <SelectItem value="10">10</SelectItem>
                  <SelectItem value="25">25</SelectItem>
                  <SelectItem value="50">50</SelectItem>
                  <SelectItem value="100">100</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12"></TableHead>
                <TableHead>Source ID</TableHead>
                <TableHead>Store Name</TableHead>
                <TableHead>Sheet Name</TableHead>
                <TableHead>Sheet URL</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created At</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sheets.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-muted-foreground">
                    No source sheets found. Add one to get started.
                  </TableCell>
                </TableRow>
              ) : (
                paginatedSheets.map((sheet) => (
                  <TableRow key={sheet.source_id}>
                    <TableCell>
                      <Checkbox
                        checked={selectedSheets.includes(sheet.source_id)}
                        onCheckedChange={() => toggleSelection(sheet.source_id)}
                      />
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {sheet.source_id.slice(0, 8)}...
                    </TableCell>
                    <TableCell>{sheet.store_name || "-"}</TableCell>
                    <TableCell>{sheet.sheet_name || "-"}</TableCell>
                    <TableCell className="max-w-[300px] truncate">
                      {sheet.sheet_url ? (
                        <a
                          href={sheet.sheet_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline"
                        >
                          {sheet.sheet_url}
                        </a>
                      ) : "-"}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={sheet.status === "Active" ? "default" : "secondary"}
                        className="cursor-pointer"
                        onClick={() => toggleSheetStatus(sheet)}
                      >
                        {sheet.status || "Unknown"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {sheet.created_at
                        ? new Date(sheet.created_at).toLocaleDateString()
                        : "-"}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          {sheets.length > 0 && (
            <div className="flex items-center justify-between pt-4">
              <div className="text-sm text-muted-foreground">
                Showing {startIndex + 1} to {Math.min(endIndex, sheets.length)} of {sheets.length} entries
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                >
                  Previous
                </Button>
                <div className="text-sm">
                  Page {currentPage} of {totalPages}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete {selectedSheets.length} sheet(s).
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteSheets}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default SourceSheets;
