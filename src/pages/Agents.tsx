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

type Agent = Tables<"agents">;

const Agents = () => {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [selectedAgents, setSelectedAgents] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [newAgent, setNewAgent] = useState({ agentName: "", restDay: "" });
  const [webhookUrl, setWebhookUrl] = useState("");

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
      .single();
    
    if (data) setWebhookUrl(data.value || "");
  };

  const handleCreateAgent = async () => {
    if (!newAgent.agentName || !newAgent.restDay) {
      toast.error("Please fill all fields");
      return;
    }

    try {
      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        mode: "no-cors",
        body: JSON.stringify({
          "agent-name": newAgent.agentName,
          "rest-day": newAgent.restDay,
        }),
      });

      toast.success("Create agent request sent to webhook");
      setCreateDialogOpen(false);
      setNewAgent({ agentName: "", restDay: "" });
    } catch (error) {
      toast.error("Failed to trigger webhook");
    }
  };

  const handleDeleteAgents = async () => {
    const { data: deleteWebhookUrl } = await supabase
      .from("settings")
      .select("value")
      .eq("key", "DELETE_AGENT_WEBHOOK_URL")
      .single();

    for (const agentId of selectedAgents) {
      const agent = agents.find(a => a.id === agentId);
      if (!agent) continue;

      try {
        await fetch(deleteWebhookUrl?.value || "", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          mode: "no-cors",
          body: JSON.stringify({
            "agent-name": agent.agent,
          }),
        });
      } catch (error) {
        console.error("Failed to call delete webhook for agent:", agentId);
      }
    }

    toast.success("Delete requests sent to webhook");
    setSelectedAgents([]);
    setDeleteDialogOpen(false);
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

  if (loading) {
    return <div>Loading...</div>;
  }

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
                  <Label htmlFor="agent-name">Agent Name</Label>
                  <Input
                    id="agent-name"
                    value={newAgent.agentName}
                    onChange={(e) => setNewAgent({ ...newAgent, agentName: e.target.value })}
                    placeholder="Enter agent name"
                  />
                </div>
                <div>
                  <Label htmlFor="rest-day">Rest Day</Label>
                  <Select
                    value={newAgent.restDay}
                    onValueChange={(value) => setNewAgent({ ...newAgent, restDay: value })}
                  >
                    <SelectTrigger id="rest-day">
                      <SelectValue placeholder="Select a day" />
                    </SelectTrigger>
                    <SelectContent>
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

      <Card>
        <CardHeader>
          <CardTitle>All Agents</CardTitle>
          <CardDescription>View and manage all agents in the system</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12"></TableHead>
                <TableHead>ID</TableHead>
                <TableHead>Agent Name</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Sheet</TableHead>
                <TableHead>URL</TableHead>
                <TableHead>Capacity</TableHead>
                <TableHead>Current</TableHead>
                <TableHead>Assigned</TableHead>
                <TableHead>Rest Day</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {agents.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} className="text-center text-muted-foreground">
                    No agents found. Create one to get started.
                  </TableCell>
                </TableRow>
              ) : (
                agents.map((agent) => (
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
                    <TableCell>{agent.current || 0}</TableCell>
                    <TableCell>{agent.assigned || 0}</TableCell>
                    <TableCell>{agent["rest-day"] || "-"}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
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
    </div>
  );
};

export default Agents;
