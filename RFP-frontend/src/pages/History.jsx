import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Filter, FileText, CheckCircle, Clock, AlertCircle, ArrowRight, Calendar, RefreshCw } from 'lucide-react';

const History = () => {
    const navigate = useNavigate();
    const [searchTerm, setSearchTerm] = useState('');
    const [filter, setFilter] = useState('All');
    const [historyData, setHistoryData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [expandedRfps, setExpandedRfps] = useState({}); // Track which RFPs are expanded
    const [rfpDetails, setRfpDetails] = useState({}); // Store detailed RFP data

    // Fetch history data from backend API
    const fetchHistory = async () => {
        setLoading(true);
        try {
            const response = await fetch('http://localhost:8000/api/rfp/dashboard');
            if (response.ok) {
                const data = await response.json();
                const rfps = data.rfps || [];
                
                // Transform backend data to match UI format
                const transformedData = rfps.map(rfp => ({
                    id: rfp.rfp_id,
                    title: rfp.sales_agent?.rfp_title || 'Untitled RFP',
                    client: 'Client', // You can extract this from sales_agent if available
                    date: new Date(rfp.discovered_at).toLocaleDateString(),
                    value: rfp.pricing_agent?.total_estimated_quote 
                        ? `$${rfp.pricing_agent.total_estimated_quote.toFixed(2)}`
                        : 'Pending',
                    status: rfp.status === 'ready' ? 'Completed' : 
                           rfp.status === 'in_progress' ? 'Processing' : 
                           rfp.status === 'needs_review' ? 'Failed' : 'New',
                    confidence: rfp.overall_confidence ? `${(rfp.overall_confidence * 100).toFixed(0)}%` : 'N/A',
                    // Store full data for inline display
                    fullData: rfp
                }));
                
                setHistoryData(transformedData);
            }
        } catch (error) {
            console.error('Error fetching history:', error);
        } finally {
            setLoading(false);
        }
    };

    const toggleRfpDetails = async (rfpId) => {
        // Toggle expansion
        setExpandedRfps(prev => ({
            ...prev,
            [rfpId]: !prev[rfpId]
        }));

        // Fetch details if not already loaded
        if (!rfpDetails[rfpId] && !expandedRfps[rfpId]) {
            try {
                const response = await fetch(`http://localhost:8000/api/rfp/${rfpId}`);
                if (response.ok) {
                    const data = await response.json();
                    setRfpDetails(prev => ({
                        ...prev,
                        [rfpId]: data
                    }));
                }
            } catch (error) {
                console.error('Error fetching RFP details:', error);
            }
        }
    };

    useEffect(() => {
        fetchHistory();
        // Auto-refresh every 10 seconds
        const interval = setInterval(fetchHistory, 10000);
        return () => clearInterval(interval);
    }, []);

    const filteredData = historyData.filter(item => {
        const matchesSearch = item.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
            item.client.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesFilter = filter === 'All' || item.status === filter;
        return matchesSearch && matchesFilter;
    });

    const getStatusIcon = (status) => {
        switch (status) {
            case 'Completed': return <CheckCircle size={16} strokeWidth={2} />;
            case 'Processing': return <Clock size={16} strokeWidth={2} />;
            case 'Failed': return <AlertCircle size={16} strokeWidth={2} />;
            default: return <FileText size={16} strokeWidth={2} />;
        }
    };

    return (
        <div className="min-h-screen px-6 py-12">
            <div className="mx-auto max-w-7xl">
                <header className="mb-8 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight text-foreground">RFP History</h1>
                        <p className="mt-2 text-sm text-muted-foreground">Archive of all analyzed and processed requests ({historyData.length} total)</p>
                    </div>
                    <div className="flex flex-col gap-3 sm:flex-row">
                        <button
                            onClick={fetchHistory}
                            className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.02] px-4 py-2 text-sm font-medium text-foreground hover:bg-white/[0.05] focus:outline-none focus:ring-2 focus:ring-primary/20"
                        >
                            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                            Refresh
                        </button>
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} strokeWidth={2} />
                            <input
                                type="text"
                                placeholder="Search history..."
                                className="h-10 w-full rounded-lg border border-white/10 bg-white/[0.02] pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20 sm:w-64"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                        <div className="relative">
                            <Filter size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" strokeWidth={2} />
                            <select
                                className="h-10 appearance-none rounded-lg border border-white/10 bg-white/[0.02] pl-10 pr-10 text-sm text-foreground focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20"
                                value={filter}
                                onChange={(e) => setFilter(e.target.value)}
                            >
                                <option value="All">All Status</option>
                                <option value="Completed">Completed</option>
                                <option value="Processing">Processing</option>
                                <option value="Failed">Failed</option>
                            </select>
                        </div>
                    </div>
                </header>

                {loading && historyData.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-white/[0.01] py-16 text-center">
                        <Clock size={48} className="mb-4 animate-spin text-primary opacity-50" strokeWidth={1.5} />
                        <h3 className="mb-2 text-xl font-semibold text-foreground">Loading History...</h3>
                        <p className="max-w-md text-sm text-muted-foreground">Fetching RFP data from database</p>
                    </div>
                ) : (
                    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                        {filteredData.length > 0 ? (
                            filteredData.map((item) => {
                                const isExpanded = expandedRfps[item.id];
                                const details = item.fullData;
                                
                                return (
                                <div key={item.id} className="glass-panel group rounded-xl p-6 transition-all hover:border-white/20">
                                    <div className="mb-4 flex items-center justify-between">
                                        <span className="rounded-md bg-white/5 px-2 py-1 text-xs font-mono font-medium text-muted-foreground">
                                            {item.id.toUpperCase()}
                                        </span>
                                        <span className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                                            item.status === 'Completed' ? 'bg-green-500/10 text-green-400' :
                                            item.status === 'Processing' ? 'bg-blue-500/10 text-blue-400' :
                                            'bg-red-500/10 text-red-400'
                                        }`}>
                                            {getStatusIcon(item.status)}
                                            {item.status}
                                        </span>
                                    </div>

                                    <h3 className="mb-2 text-lg font-semibold text-foreground">{item.title}</h3>
                                    <p className="mb-4 text-sm text-primary">{item.client}</p>

                                    <div className="mb-4 space-y-2 border-t border-white/5 pt-4">
                                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                            <Calendar size={14} strokeWidth={2} />
                                            <span>{item.date}</span>
                                        </div>
                                        <div className="flex items-center justify-between text-xs">
                                            <span className="text-muted-foreground">Value:</span>
                                            <span className="font-semibold text-foreground">{item.value}</span>
                                        </div>
                                        {item.confidence && (
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="text-muted-foreground">Confidence:</span>
                                                <span className="font-semibold text-primary">{item.confidence}</span>
                                            </div>
                                        )}
                                    </div>

                                    {/* Inline Results Display */}
                                    {item.status === 'Completed' && details && (
                                        <div className="mt-4 space-y-3 border-t border-white/5 pt-4">
                                            {/* Summary */}
                                            {details.sales_agent?.summary && (
                                                <div className="space-y-1">
                                                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Summary</h4>
                                                    <p className="text-sm text-foreground/80 line-clamp-3">{details.sales_agent.summary}</p>
                                                </div>
                                            )}

                                            {/* Technical Matches */}
                                            {details.technical_agent?.matched_skus && details.technical_agent.matched_skus.length > 0 && (
                                                <div className="space-y-2">
                                                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Technical Matches ({details.technical_agent.matched_skus.length})</h4>
                                                    <div className="space-y-1.5">
                                                        {details.technical_agent.matched_skus.slice(0, 3).map((sku, idx) => (
                                                            <div key={idx} className="flex items-start justify-between rounded-md bg-white/5 px-3 py-2 text-xs">
                                                                <div className="flex-1">
                                                                    <div className="font-medium text-foreground">{sku.rfp_requirement}</div>
                                                                    <div className="text-muted-foreground">SKU: {sku.sku_id}</div>
                                                                </div>
                                                                <span className="ml-2 rounded-full bg-green-500/10 px-2 py-0.5 text-xs font-medium text-green-400">
                                                                    {(sku.confidence_score * 100).toFixed(0)}%
                                                                </span>
                                                            </div>
                                                        ))}
                                                        {details.technical_agent.matched_skus.length > 3 && (
                                                            <div className="text-xs text-muted-foreground text-center pt-1">
                                                                +{details.technical_agent.matched_skus.length - 3} more items
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            )}

                                            {/* Pricing Breakdown */}
                                            {details.pricing_agent && details.pricing_agent.total_estimated_quote > 0 && (
                                                <div className="space-y-2">
                                                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Pricing Breakdown</h4>
                                                    <div className="space-y-1 rounded-md bg-white/5 p-3 text-xs">
                                                        <div className="flex justify-between">
                                                            <span className="text-muted-foreground">Base Cost:</span>
                                                            <span className="font-medium text-foreground">${details.pricing_agent.total_base_cost?.toFixed(2) || '0.00'}</span>
                                                        </div>
                                                        {details.pricing_agent.testing_costs > 0 && (
                                                            <div className="flex justify-between">
                                                                <span className="text-muted-foreground">Testing:</span>
                                                                <span className="font-medium text-foreground">${details.pricing_agent.testing_costs.toFixed(2)}</span>
                                                            </div>
                                                        )}
                                                        {details.pricing_agent.logistics_costs > 0 && (
                                                            <div className="flex justify-between">
                                                                <span className="text-muted-foreground">Logistics:</span>
                                                                <span className="font-medium text-foreground">${details.pricing_agent.logistics_costs.toFixed(2)}</span>
                                                            </div>
                                                        )}
                                                        <div className="flex justify-between border-t border-white/10 pt-1 mt-1">
                                                            <span className="font-semibold text-foreground">Total:</span>
                                                            <span className="font-semibold text-primary">${details.pricing_agent.total_estimated_quote.toFixed(2)}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}

                                            {/* View Full Report Button */}
                                            <button
                                                className="flex w-full items-center justify-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-4 py-2 text-sm font-medium text-primary transition-all hover:bg-primary/20"
                                                onClick={() => navigate(`/report?rfp=${item.id}`)}
                                            >
                                                View Full Report
                                                <ArrowRight size={16} strokeWidth={2} />
                                            </button>
                                        </div>
                                    )}

                                    {/* Processing Status */}
                                    {item.status === 'Processing' && (
                                        <div className="mt-4 rounded-lg bg-blue-500/10 px-4 py-3 text-center text-sm text-blue-400">
                                            Analysis in Progress...
                                        </div>
                                    )}

                                    {/* Failed Status */}
                                    {item.status === 'Failed' && (
                                        <div className="mt-4 rounded-lg bg-red-500/10 px-4 py-3 text-center text-sm text-red-400">
                                            Processing Failed
                                        </div>
                                    )}
                                </div>
                            )})
                        ) : (
                            <div className="col-span-full flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-white/[0.01] py-16 text-center">
                                <FileText size={48} className="mb-4 text-muted-foreground opacity-50" strokeWidth={1.5} />
                                <h3 className="mb-2 text-xl font-semibold text-foreground">No History Found</h3>
                                <p className="max-w-md text-sm text-muted-foreground">
                                    {searchTerm || filter !== 'All' 
                                        ? 'No RFPs match your search criteria. Try adjusting your filters.'
                                        : 'Your RFP analysis history will appear here once you process proposals.'}
                                </p>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default History;
