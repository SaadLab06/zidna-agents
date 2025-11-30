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
import { Plus, Trash2, RefreshCw, MoreVertical, Search, Edit } from "lucide-react";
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

type Agent = Tables<"agents">;

const Agents = () => {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [selectedAgents, setSelectedAgents] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingAgent, setEditingAgent] = useState<Agent | null>(null);
  const [newAgent, setNewAgent] = useState({ agentName: "", restDay: "", capacity: "", products: [] as string[], skus: [] as string[] });
  const [webhookUrl, setWebhookUrl] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [searchQuery, setSearchQuery] = useState("");
  const [restDayFilter, setRestDayFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<string>("id");

  useEffect(() => {
    fetchAgents();
    fetchWebhookUrl();
    
    const channel = supabase
      .channel('agents-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'agents' }, () => {
        fetchAgents();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchAgents = async () => {
    try {
      const { data, error } = await supabase
        .from("agents")
        .select("*")
        .order("id", { ascending: true });

      if (error) throw error;
      setAgents(data || []);
    } catch (error) {
      toast.error("Failed to fetch agents");
    } finally {
      setLoading(false);
    }
  };

  const fetchWebhookUrl = async () => {
    const { data } = await supabase
      .from("settings")
      .select("value")
      .eq("key", "CREATE_AGENT_WEBHOOK_URL")
      .maybeSingle();
    
    if (data) setWebhookUrl(data.value || "");
  };

  const handleEditAgent = async () => {
    if (!editingAgent) return;

    try {
      const { error } = await supabase
        .from("agents")
        .update({ 
          agent: editingAgent.agent,
          "rest-day": editingAgent["rest-day"],
          capacity: editingAgent.capacity,
          products: editingAgent.products,
          skus: editingAgent.skus,
          sheet: editingAgent.sheet,
          url: editingAgent.url,
        })
        .eq("id", editingAgent.id);

      if (error) throw error;
      
      toast.success("Agent updated successfully");
      setEditDialogOpen(false);
      setEditingAgent(null);
    } catch (error) {
      toast.error("Failed to update agent");
    }
  };

  const handleCreateAgent = async () => {
    if (!newAgent.agentName || !newAgent.restDay) {
      toast.error("Please fill all required fields");
      return;
    }

    try {
      await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          "agent-name": newAgent.agentName,
          "rest-day": newAgent.restDay,
          capacity: newAgent.capacity ? parseInt(newAgent.capacity) : undefined,
          products: newAgent.products.length > 0 ? newAgent.products : undefined,
        }),
      });

      toast.success("Create agent request sent to webhook");
      setCreateDialogOpen(false);
      setNewAgent({ agentName: "", restDay: "", capacity: "", products: [], skus: [] });
    } catch (error) {
      toast.error("Failed to trigger webhook");
    }
  };

  const handleDeleteAgents = async () => {
    const { data: deleteWebhookUrl } = await supabase
      .from("settings")
      .select("value")
      .eq("key", "DELETE_AGENT_WEBHOOK_URL")
      .maybeSingle();

    const agentsToDelete = selectedAgents.map(agentId => {
      const agent = agents.find(a => a.id === agentId);
      return {
        id: agentId,
        "agent-name": agent?.agent || "",
      };
    });

    try {
      await fetch(deleteWebhookUrl?.value || "", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agents: agentsToDelete }),
      });

      toast.success("Delete request sent to webhook");
      setSelectedAgents([]);
      setDeleteDialogOpen(false);
    } catch (error) {
      toast.error("Failed to trigger webhook");
    }
  };

  const handleBulkStatusUpdate = async (status: "Active" | "Non-active") => {
    try {
      const { error } = await supabase
        .from("agents")
        .update({ status })
        .in("id", selectedAgents);

      if (error) throw error;
      
      toast.success(`Updated ${selectedAgents.length} agent(s) to ${status}`);
      setSelectedAgents([]);
    } catch (error) {
      toast.error("Failed to update agents");
    }
  };

  const toggleAgentStatus = async (agent: Agent) => {
    const newStatus = agent.status === "Active" ? "Non-active" : "Active";
    
    const { error } = await supabase
      .from("agents")
      .update({ status: newStatus })
      .eq("id", agent.id);

    if (error) {
      toast.error("Failed to update status");
    } else {
      toast.success(`Status updated to ${newStatus}`);
    }
  };

  const toggleSelection = (id: number) => {
    setSelectedAgents(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedAgents.length === filteredAndSortedAgents.length) {
      setSelectedAgents([]);
    } else {
      setSelectedAgents(filteredAndSortedAgents.map(agent => agent.id));
    }
  };

  // Filter and sort agents
  const filteredAndSortedAgents = agents
    .filter(agent => {
      // Search filter
      const matchesSearch = !searchQuery || 
        agent.agent?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        agent.id.toString().includes(searchQuery);
      
      // Rest day filter
      const matchesRestDay = restDayFilter === "all" || 
        agent["rest-day"] === restDayFilter;

      return matchesSearch && matchesRestDay;
    })
    .sort((a, b) => {
      switch (sortBy) {
        case "id":
          return a.id - b.id;
        case "capacity":
          return (b.capacity || 0) - (a.capacity || 0);
        default:
          return 0;
      }
    });

  if (loading) {
    return <div>Loading...</div>;
  }

  // Pagination logic
  const totalPages = Math.ceil(filteredAndSortedAgents.length / rowsPerPage);
  const startIndex = (currentPage - 1) * rowsPerPage;
  const endIndex = startIndex + rowsPerPage;
  const paginatedAgents = filteredAndSortedAgents.slice(startIndex, endIndex);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Agents Management</h1>
          <p className="text-muted-foreground">Manage your confirmation agents</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={fetchAgents}
            disabled={loading}
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
          {selectedAgents.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline">
                  <MoreVertical className="mr-2 h-4 w-4" />
                  Bulk Actions ({selectedAgents.length})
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
                Create Agent
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create New Agent</DialogTitle>
                <DialogDescription>
                  Add a new agent to the system. This will trigger the webhook.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="agent-name">Agent Name *</Label>
                  <Input
                    id="agent-name"
                    value={newAgent.agentName}
                    onChange={(e) => setNewAgent({ ...newAgent, agentName: e.target.value })}
                    placeholder="Enter agent name"
                  />
                </div>
                <div>
                  <Label htmlFor="rest-day">Rest Day *</Label>
                  <Select
                    value={newAgent.restDay}
                    onValueChange={(value) => setNewAgent({ ...newAgent, restDay: value })}
                  >
                    <SelectTrigger id="rest-day">
                      <SelectValue placeholder="Select a day" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="No rest day">No rest day</SelectItem>
                      <SelectItem value="Monday">Monday</SelectItem>
                      <SelectItem value="Tuesday">Tuesday</SelectItem>
                      <SelectItem value="Wednesday">Wednesday</SelectItem>
                      <SelectItem value="Thursday">Thursday</SelectItem>
                      <SelectItem value="Friday">Friday</SelectItem>
                      <SelectItem value="Saturday">Saturday</SelectItem>
                      <SelectItem value="Sunday">Sunday</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="capacity">Capacity</Label>
                  <Input
                    id="capacity"
                    type="number"
                    min="0"
                    value={newAgent.capacity}
                    onChange={(e) => setNewAgent({ ...newAgent, capacity: e.target.value })}
                    placeholder="Enter capacity"
                  />
                </div>
                <div>
                  <Label htmlFor="products">Products</Label>
                  <div className="flex gap-2">
                    <Input
                      id="products"
                      placeholder="Enter product name and press Add"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const value = e.currentTarget.value.trim();
                          if (value && !newAgent.products.includes(value)) {
                            setNewAgent({ ...newAgent, products: [...newAgent.products, value] });
                            e.currentTarget.value = '';
                          }
                        }
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={(e) => {
                        const input = document.getElementById('products') as HTMLInputElement;
                        const value = input?.value.trim();
                        if (value && !newAgent.products.includes(value)) {
                          setNewAgent({ ...newAgent, products: [...newAgent.products, value] });
                          input.value = '';
                        }
                      }}
                    >
                      Add
                    </Button>
                  </div>
                  {newAgent.products.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-2">
                      {newAgent.products.map((product) => (
                        <Badge 
                          key={product} 
                          variant="secondary"
                          className="cursor-pointer"
                          onClick={() => setNewAgent({ 
                            ...newAgent, 
                            products: newAgent.products.filter(p => p !== product) 
                          })}
                        >
                          {product} ×
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <Label htmlFor="skus">SKUs</Label>
                  <div className="flex gap-2">
                    <Input
                      id="skus"
                      placeholder="Enter SKU and press Add"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const value = e.currentTarget.value.trim();
                          if (value && !newAgent.skus.includes(value)) {
                            setNewAgent({ ...newAgent, skus: [...newAgent.skus, value] });
                            e.currentTarget.value = '';
                          }
                        }
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={(e) => {
                        const input = document.getElementById('skus') as HTMLInputElement;
                        const value = input?.value.trim();
                        if (value && !newAgent.skus.includes(value)) {
                          setNewAgent({ ...newAgent, skus: [...newAgent.skus, value] });
                          input.value = '';
                        }
                      }}
                    >
                      Add
                    </Button>
                  </div>
                  {newAgent.skus.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-2">
                      {newAgent.skus.map((sku) => (
                        <Badge 
                          key={sku} 
                          variant="secondary"
                          className="cursor-pointer"
                          onClick={() => setNewAgent({ 
                            ...newAgent, 
                            skus: newAgent.skus.filter(s => s !== sku) 
                          })}
                        >
                          {sku} ×
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setCreateDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleCreateAgent}>Create</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Search and Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by agent name or ID..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                className="pl-10"
              />
            </div>
            <div className="flex gap-2">
              <Select value={restDayFilter} onValueChange={(value) => {
                setRestDayFilter(value);
                setCurrentPage(1);
              }}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Filter by rest day" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Rest Days</SelectItem>
                  <SelectItem value="No rest day">No rest day</SelectItem>
                  <SelectItem value="Monday">Monday</SelectItem>
                  <SelectItem value="Tuesday">Tuesday</SelectItem>
                  <SelectItem value="Wednesday">Wednesday</SelectItem>
                  <SelectItem value="Thursday">Thursday</SelectItem>
                  <SelectItem value="Friday">Friday</SelectItem>
                  <SelectItem value="Saturday">Saturday</SelectItem>
                  <SelectItem value="Sunday">Sunday</SelectItem>
                </SelectContent>
              </Select>
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Sort by" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="id">ID (Default)</SelectItem>
                  <SelectItem value="capacity">Capacity (High-Low)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>All Agents</CardTitle>
              <CardDescription>View and manage all agents in the system</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Label htmlFor="rows-per-page" className="text-sm">Rows per page:</Label>
              <Select
                value={rowsPerPage.toString()}
                onValueChange={(value) => {
                  setRowsPerPage(Number(value));
                  setCurrentPage(1);
                }}
              >
                <SelectTrigger id="rows-per-page" className="w-20">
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
                <TableHead className="w-12">
                  <Checkbox
                    checked={selectedAgents.length === filteredAndSortedAgents.length && filteredAndSortedAgents.length > 0}
                    onCheckedChange={toggleSelectAll}
                  />
                </TableHead>
                <TableHead>ID</TableHead>
                <TableHead>Agent Name</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Sheet</TableHead>
                <TableHead>URL</TableHead>
                <TableHead>Capacity</TableHead>
                <TableHead>Rest Day</TableHead>
                <TableHead>Products</TableHead>
                <TableHead>SKUs</TableHead>
                <TableHead className="w-12"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredAndSortedAgents.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} className="text-center text-muted-foreground">
                    {searchQuery || restDayFilter !== "all" ? "No agents match your filters." : "No agents found. Create one to get started."}
                  </TableCell>
                </TableRow>
              ) : (
                paginatedAgents.map((agent) => (
                  <TableRow key={agent.id}>
                    <TableCell>
                      <Checkbox
                        checked={selectedAgents.includes(agent.id)}
                        onCheckedChange={() => toggleSelection(agent.id)}
                      />
                    </TableCell>
                    <TableCell className="font-medium">{agent.id}</TableCell>
                    <TableCell>{agent.agent || "-"}</TableCell>
                    <TableCell>
                      <Badge
                        variant={agent.status === "Active" ? "default" : "secondary"}
                        className="cursor-pointer"
                        onClick={() => toggleAgentStatus(agent)}
                      >
                        {agent.status || "Unknown"}
                      </Badge>
                    </TableCell>
                    <TableCell>{agent.sheet || "-"}</TableCell>
                    <TableCell className="max-w-[200px] truncate">
                      {agent.url ? (
                        <a
                          href={agent.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline"
                        >
                          {agent.url}
                        </a>
                      ) : "-"}
                    </TableCell>
                    <TableCell>{agent.capacity || 0}</TableCell>
                    <TableCell>{agent["rest-day"] || "-"}</TableCell>
                    <TableCell>
                      {agent.products && agent.products.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {agent.products.map((product, idx) => (
                            <Badge key={idx} variant="outline" className="text-xs">
                              {product}
                            </Badge>
                          ))}
                        </div>
                      ) : "-"}
                    </TableCell>
                    <TableCell>
                      {agent.skus && agent.skus.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {agent.skus.map((sku, idx) => (
                            <Badge key={idx} variant="outline" className="text-xs">
                              {sku}
                            </Badge>
                          ))}
                        </div>
                      ) : "-"}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setEditingAgent(agent);
                          setEditDialogOpen(true);
                        }}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          {filteredAndSortedAgents.length > 0 && (
            <div className="flex items-center justify-between pt-4">
              <div className="text-sm text-muted-foreground">
                Showing {startIndex + 1} to {Math.min(endIndex, filteredAndSortedAgents.length)} of {filteredAndSortedAgents.length} entries
                {(searchQuery || restDayFilter !== "all") && ` (filtered from ${agents.length} total)`}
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
              This will send delete requests to the webhook for {selectedAgents.length} agent(s).
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteAgents}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Edit Agent Dialog */}
        <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Agent</DialogTitle>
              <DialogDescription>
                Update the details for agent: {editingAgent?.agent}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="edit-agent-name">Agent Name</Label>
                <Input
                  id="edit-agent-name"
                  value={editingAgent?.agent || ""}
                  onChange={(e) => {
                    if (editingAgent) {
                      setEditingAgent({ ...editingAgent, agent: e.target.value });
                    }
                  }}
                  placeholder="Enter agent name"
                />
              </div>
              <div>
                <Label htmlFor="edit-sheet">Sheet</Label>
                <Input
                  id="edit-sheet"
                  value={editingAgent?.sheet || ""}
                  onChange={(e) => {
                    if (editingAgent) {
                      setEditingAgent({ ...editingAgent, sheet: e.target.value });
                    }
                  }}
                  placeholder="Enter sheet name"
                />
              </div>
              <div>
                <Label htmlFor="edit-url">URL</Label>
                <Input
                  id="edit-url"
                  value={editingAgent?.url || ""}
                  onChange={(e) => {
                    if (editingAgent) {
                      setEditingAgent({ ...editingAgent, url: e.target.value });
                    }
                  }}
                  placeholder="Enter URL"
                />
              </div>
              <div>
                <Label htmlFor="edit-capacity">Capacity</Label>
                <Input
                  id="edit-capacity"
                  type="number"
                  min="0"
                  value={editingAgent?.capacity || 0}
                  onChange={(e) => {
                    if (editingAgent) {
                      setEditingAgent({ ...editingAgent, capacity: parseInt(e.target.value) || 0 });
                    }
                  }}
                  placeholder="Enter capacity"
                />
              </div>
              <div>
                <Label htmlFor="edit-rest-day">Rest Day</Label>
                <Select
                  value={editingAgent?.["rest-day"] || ""}
                  onValueChange={(value) => {
                    if (editingAgent) {
                      setEditingAgent({ ...editingAgent, "rest-day": value });
                    }
                  }}
                >
                  <SelectTrigger id="edit-rest-day">
                    <SelectValue placeholder="Select a day" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="No rest day">No rest day</SelectItem>
                    <SelectItem value="Monday">Monday</SelectItem>
                    <SelectItem value="Tuesday">Tuesday</SelectItem>
                    <SelectItem value="Wednesday">Wednesday</SelectItem>
                    <SelectItem value="Thursday">Thursday</SelectItem>
                    <SelectItem value="Friday">Friday</SelectItem>
                    <SelectItem value="Saturday">Saturday</SelectItem>
                    <SelectItem value="Sunday">Sunday</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="edit-products">Products</Label>
                <div className="flex gap-2">
                  <Input
                    id="edit-products"
                    placeholder="Enter product name and press Add"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const value = e.currentTarget.value.trim();
                        if (value && editingAgent && !editingAgent.products?.includes(value)) {
                          setEditingAgent({ 
                            ...editingAgent, 
                            products: [...(editingAgent.products || []), value] 
                          });
                          e.currentTarget.value = '';
                        }
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      const input = document.getElementById('edit-products') as HTMLInputElement;
                      const value = input?.value.trim();
                      if (value && editingAgent && !editingAgent.products?.includes(value)) {
                        setEditingAgent({ 
                          ...editingAgent, 
                          products: [...(editingAgent.products || []), value] 
                        });
                        input.value = '';
                      }
                    }}
                  >
                    Add
                  </Button>
                </div>
                {editingAgent?.products && editingAgent.products.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {editingAgent.products.map((product) => (
                      <Badge 
                        key={product} 
                        variant="secondary"
                        className="cursor-pointer"
                        onClick={() => {
                          if (editingAgent) {
                            setEditingAgent({ 
                              ...editingAgent, 
                              products: editingAgent.products?.filter(p => p !== product) || []
                            });
                          }
                        }}
                      >
                        {product} ×
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <Label htmlFor="edit-skus">SKUs</Label>
                <div className="flex gap-2">
                  <Input
                    id="edit-skus"
                    placeholder="Enter SKU and press Add"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const value = e.currentTarget.value.trim();
                        if (value && editingAgent && !editingAgent.skus?.includes(value)) {
                          setEditingAgent({ 
                            ...editingAgent, 
                            skus: [...(editingAgent.skus || []), value] 
                          });
                          e.currentTarget.value = '';
                        }
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      const input = document.getElementById('edit-skus') as HTMLInputElement;
                      const value = input?.value.trim();
                      if (value && editingAgent && !editingAgent.skus?.includes(value)) {
                        setEditingAgent({ 
                          ...editingAgent, 
                          skus: [...(editingAgent.skus || []), value] 
                        });
                        input.value = '';
                      }
                    }}
                  >
                    Add
                  </Button>
                </div>
                {editingAgent?.skus && editingAgent.skus.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {editingAgent.skus.map((sku) => (
                      <Badge 
                        key={sku} 
                        variant="secondary"
                        className="cursor-pointer"
                        onClick={() => {
                          if (editingAgent) {
                            setEditingAgent({ 
                              ...editingAgent, 
                              skus: editingAgent.skus?.filter(s => s !== sku) || []
                            });
                          }
                        }}
                      >
                        {sku} ×
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => {
                setEditDialogOpen(false);
                setEditingAgent(null);
              }}>
                Cancel
              </Button>
              <Button onClick={handleEditAgent}>Save Changes</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  };

  export default Agents;
