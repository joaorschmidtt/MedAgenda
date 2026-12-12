/*
   Licensed to the Apache Software Foundation (ASF) under one or more
   contributor license agreements.  See the NOTICE file distributed with
   this work for additional information regarding copyright ownership.
   The ASF licenses this file to You under the Apache License, Version 2.0
   (the "License"); you may not use this file except in compliance with
   the License.  You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
*/
var showControllersOnly = false;
var seriesFilter = "";
var filtersOnlySampleSeries = true;

/*
 * Add header in statistics table to group metrics by category
 * format
 *
 */
function summaryTableHeader(header) {
    var newRow = header.insertRow(-1);
    newRow.className = "tablesorter-no-sort";
    var cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 1;
    cell.innerHTML = "Requests";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 3;
    cell.innerHTML = "Executions";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 7;
    cell.innerHTML = "Response Times (ms)";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 1;
    cell.innerHTML = "Throughput";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 2;
    cell.innerHTML = "Network (KB/sec)";
    newRow.appendChild(cell);
}

/*
 * Populates the table identified by id parameter with the specified data and
 * format
 *
 */
function createTable(table, info, formatter, defaultSorts, seriesIndex, headerCreator) {
    var tableRef = table[0];

    // Create header and populate it with data.titles array
    var header = tableRef.createTHead();

    // Call callback is available
    if(headerCreator) {
        headerCreator(header);
    }

    var newRow = header.insertRow(-1);
    for (var index = 0; index < info.titles.length; index++) {
        var cell = document.createElement('th');
        cell.innerHTML = info.titles[index];
        newRow.appendChild(cell);
    }

    var tBody;

    // Create overall body if defined
    if(info.overall){
        tBody = document.createElement('tbody');
        tBody.className = "tablesorter-no-sort";
        tableRef.appendChild(tBody);
        var newRow = tBody.insertRow(-1);
        var data = info.overall.data;
        for(var index=0;index < data.length; index++){
            var cell = newRow.insertCell(-1);
            cell.innerHTML = formatter ? formatter(index, data[index]): data[index];
        }
    }

    // Create regular body
    tBody = document.createElement('tbody');
    tableRef.appendChild(tBody);

    var regexp;
    if(seriesFilter) {
        regexp = new RegExp(seriesFilter, 'i');
    }
    // Populate body with data.items array
    for(var index=0; index < info.items.length; index++){
        var item = info.items[index];
        if((!regexp || filtersOnlySampleSeries && !info.supportsControllersDiscrimination || regexp.test(item.data[seriesIndex]))
                &&
                (!showControllersOnly || !info.supportsControllersDiscrimination || item.isController)){
            if(item.data.length > 0) {
                var newRow = tBody.insertRow(-1);
                for(var col=0; col < item.data.length; col++){
                    var cell = newRow.insertCell(-1);
                    cell.innerHTML = formatter ? formatter(col, item.data[col]) : item.data[col];
                }
            }
        }
    }

    // Add support of columns sort
    table.tablesorter({sortList : defaultSorts});
}

$(document).ready(function() {

    // Customize table sorter default options
    $.extend( $.tablesorter.defaults, {
        theme: 'blue',
        cssInfoBlock: "tablesorter-no-sort",
        widthFixed: true,
        widgets: ['zebra']
    });

    var data = {"OkPercent": 92.86746248171491, "KoPercent": 7.132537518285085};
    var dataset = [
        {
            "label" : "FAIL",
            "data" : data.KoPercent,
            "color" : "#FF6347"
        },
        {
            "label" : "PASS",
            "data" : data.OkPercent,
            "color" : "#9ACD32"
        }];
    $.plot($("#flot-requests-summary"), dataset, {
        series : {
            pie : {
                show : true,
                radius : 1,
                label : {
                    show : true,
                    radius : 3 / 4,
                    formatter : function(label, series) {
                        return '<div style="font-size:8pt;text-align:center;padding:2px;color:white;">'
                            + label
                            + '<br/>'
                            + Math.round10(series.percent, -2)
                            + '%</div>';
                    },
                    background : {
                        opacity : 0.5,
                        color : '#000'
                    }
                }
            }
        },
        legend : {
            show : true
        }
    });

    // Creates APDEX table
    createTable($("#apdexTable"), {"supportsControllersDiscrimination": true, "overall": {"data": [0.8522836039224893, 500, 1500, "Total"], "isController": false}, "titles": ["Apdex", "T (Toleration threshold)", "F (Frustration threshold)", "Label"], "items": [{"data": [0.7666838993908607, 500, 1500, "02 Painel inicial"], "isController": false}, {"data": [0.8876924123234567, 500, 1500, "04 Médicos ativos"], "isController": false}, {"data": [0.88944893242099, 500, 1500, "06 Agenda do dia (RNF03)"], "isController": false}, {"data": [0.8492094231294997, 500, 1500, "05 Horários livres (RNF03)"], "isController": false}, {"data": [0.17075, 500, 1500, "01 Login"], "isController": false}, {"data": [0.8847594970995192, 500, 1500, "03 Notificações não lidas"], "isController": false}]}, function(index, item){
        switch(index){
            case 0:
                item = item.toFixed(3);
                break;
            case 1:
            case 2:
                item = formatDuration(item);
                break;
        }
        return item;
    }, [[0, 0]], 3);

    // Create statistics table
    createTable($("#statisticsTable"), {"supportsControllersDiscrimination": true, "overall": {"data": ["Total", 442984, 31596, 7.132537518285085, 997.0751900746017, 1, 30048, 99.0, 1544.3000000000102, 11584.95, 30029.0, 273.8924114222825, 271.3476647635583, 120.86098388138268], "isController": false}, "titles": ["Label", "#Samples", "FAIL", "Error %", "Average", "Min", "Max", "Median", "90th pct", "95th pct", "99th pct", "Transactions/s", "Received", "Sent"], "items": [{"data": ["02 Painel inicial", 88978, 6305, 7.086021263683158, 1174.6283575715368, 2, 30048, 449.5, 2196.30000000001, 19112.550000000036, 30030.0, 55.089688375306785, 144.07139832348182, 23.547540950968582], "isController": false}, {"data": ["04 Médicos ativos", 88222, 6149, 6.969916800797987, 860.8950035138668, 1, 30032, 168.5, 614.0, 11485.200000000026, 30029.0, 54.725945353455714, 75.75675253645315, 23.328915986614096], "isController": false}, {"data": ["06 Agenda do dia (RNF03)", 87394, 5843, 6.6858136714190906, 827.8425177929774, 1, 30034, 167.0, 525.9000000000015, 9585.700000000019, 30029.0, 54.349468688141364, 15.575807516599804, 24.161574487515868], "isController": false}, {"data": ["05 Horários livres (RNF03)", 87784, 6526, 7.434156566116832, 897.9140276132313, 1, 30031, 237.0, 908.9000000000015, 10144.800000000003, 30029.0, 54.53065889763388, 18.12361894124928, 25.884482412714856], "isController": false}, {"data": ["01 Login", 2000, 504, 25.2, 13485.315499999992, 80, 30048, 10395.0, 30029.0, 30030.0, 30031.0, 1.4593938261803576, 2.0251398144891537, 0.29538116789997604], "isController": false}, {"data": ["03 Notificações não lidas", 88606, 6269, 7.075141638263775, 937.6431618626262, 1, 30033, 171.0, 673.8000000000029, 14611.050000000043, 30030.0, 54.899103396016926, 16.75961036648401, 24.108123391204284], "isController": false}]}, function(index, item){
        switch(index){
            // Errors pct
            case 3:
                item = item.toFixed(2) + '%';
                break;
            // Mean
            case 4:
            // Mean
            case 7:
            // Median
            case 8:
            // Percentile 1
            case 9:
            // Percentile 2
            case 10:
            // Percentile 3
            case 11:
            // Throughput
            case 12:
            // Kbytes/s
            case 13:
            // Sent Kbytes/s
                item = item.toFixed(2);
                break;
        }
        return item;
    }, [[0, 0]], 0, summaryTableHeader);

    // Create error table
    createTable($("#errorsTable"), {"supportsControllersDiscrimination": false, "titles": ["Type of error", "Number of errors", "% in errors", "% in all samples"], "items": [{"data": ["Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: localhost:3000 failed to respond", 190, 0.601341942017977, 0.04289093962761635], "isController": false}, {"data": ["401/Unauthorized", 25635, 81.13368780858336, 5.7868907229155], "isController": false}, {"data": ["404/Not Found", 512, 1.6204582858589696, 0.11557979520705036], "isController": false}, {"data": ["Non HTTP response code: java.net.SocketTimeoutException/Non HTTP response message: Read timed out", 5259, 16.64451196353969, 1.1871760605349178], "isController": false}]}, function(index, item){
        switch(index){
            case 2:
            case 3:
                item = item.toFixed(2) + '%';
                break;
        }
        return item;
    }, [[1, 1]]);

        // Create top5 errors by sampler
    createTable($("#top5ErrorsBySamplerTable"), {"supportsControllersDiscrimination": false, "overall": {"data": ["Total", 442984, 31596, "401/Unauthorized", 25635, "Non HTTP response code: java.net.SocketTimeoutException/Non HTTP response message: Read timed out", 5259, "404/Not Found", 512, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: localhost:3000 failed to respond", 190, "", ""], "isController": false}, "titles": ["Sample", "#Samples", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors"], "items": [{"data": ["02 Painel inicial", 88978, 6305, "401/Unauthorized", 5155, "Non HTTP response code: java.net.SocketTimeoutException/Non HTTP response message: Read timed out", 1079, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: localhost:3000 failed to respond", 71, "", "", "", ""], "isController": false}, {"data": ["04 Médicos ativos", 88222, 6149, "401/Unauthorized", 5225, "Non HTTP response code: java.net.SocketTimeoutException/Non HTTP response message: Read timed out", 889, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: localhost:3000 failed to respond", 35, "", "", "", ""], "isController": false}, {"data": ["06 Agenda do dia (RNF03)", 87394, 5843, "401/Unauthorized", 5003, "Non HTTP response code: java.net.SocketTimeoutException/Non HTTP response message: Read timed out", 818, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: localhost:3000 failed to respond", 22, "", "", "", ""], "isController": false}, {"data": ["05 Horários livres (RNF03)", 87784, 6526, "401/Unauthorized", 5087, "Non HTTP response code: java.net.SocketTimeoutException/Non HTTP response message: Read timed out", 886, "404/Not Found", 512, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: localhost:3000 failed to respond", 41, "", ""], "isController": false}, {"data": ["01 Login", 2000, 504, "Non HTTP response code: java.net.SocketTimeoutException/Non HTTP response message: Read timed out", 504, "", "", "", "", "", "", "", ""], "isController": false}, {"data": ["03 Notificações não lidas", 88606, 6269, "401/Unauthorized", 5165, "Non HTTP response code: java.net.SocketTimeoutException/Non HTTP response message: Read timed out", 1083, "Non HTTP response code: org.apache.http.NoHttpResponseException/Non HTTP response message: localhost:3000 failed to respond", 21, "", "", "", ""], "isController": false}]}, function(index, item){
        return item;
    }, [[0, 0]], 0);

});
